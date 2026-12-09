package com.mahimabilling.invoice;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.BusinessTime;
import com.mahimabilling.common.PageResponse;
import com.mahimabilling.company.Company;
import com.mahimabilling.company.CompanyRepository;
import com.mahimabilling.customer.Customer;
import com.mahimabilling.customer.CustomerRepository;
import com.mahimabilling.invoice.InvoiceDtos.*;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceService {
    private static final Pattern STATE_CODE = Pattern.compile("\\((\\d{2})\\)\\s*$");
    private static final java.time.LocalDate GST_START = java.time.LocalDate.of(2017, 7, 1);

    private final InvoiceRepository invoices;
    private final InvoiceSequenceRepository sequences;
    private final CompanyRepository companies;
    private final CustomerRepository customers;
    private final InvoiceMapper mapper;
    private final AuditService audit;

    public InvoiceService(InvoiceRepository invoices, InvoiceSequenceRepository sequences, CompanyRepository companies,
                          CustomerRepository customers, InvoiceMapper mapper, AuditService audit) {
        this.invoices = invoices; this.sequences = sequences; this.companies = companies; this.customers = customers;
        this.mapper = mapper; this.audit = audit;
    }

    @Transactional(readOnly = true)
    public PageResponse<InvoiceSummary> search(InvoiceFilter filter, int page, int size) {
        var pageable = PageResponse.pageable(page, size, Sort.by(Sort.Direction.DESC, "invoiceDate").and(Sort.by(Sort.Direction.DESC, "id")));
        return PageResponse.of(invoices.findAll(specification(filter), pageable).map(mapper::toSummary));
    }

    @Transactional(readOnly = true)
    public InvoiceResponse get(Long id) { return mapper.toResponse(find(id)); }

    @Transactional
    public InvoiceResponse create(InvoiceRequest r) {
        Company company = companies.lockById(r.companyId()).orElseThrow(() -> ApiException.badRequest("Company not found"));
        if (!company.isActive()) throw ApiException.badRequest("Company is inactive");
        Customer customer = customers.findById(r.customerId()).orElseThrow(() -> ApiException.badRequest("Customer not found"));
        validateDates(r);

        Invoice invoice = new Invoice();
        invoice.setCompany(company);
        invoice.setCustomer(customer);
        invoice.setFinancialYear(FinancialYear.startYear(r.invoiceDate()));
        invoice.setInvoiceNumber(nextNumber(company.getId(), invoice.getFinancialYear()));
        invoice.setCreatedBy(AuditService.currentUsername());
        apply(invoice, r, company);
        invoices.save(invoice);
        audit.log("INVOICE_CREATED", "Invoice", invoice.getId(), invoice.getInvoiceNumber() + " total " + invoice.getGrandTotal());
        return mapper.toResponse(invoice);
    }

    @Transactional
    public InvoiceResponse update(Long id, InvoiceRequest r) {
        Invoice invoice = invoices.lockById(id).orElseThrow(() -> ApiException.notFound("Invoice"));
        if (invoice.getStatus() == InvoiceStatus.CANCELLED) throw ApiException.badRequest("A cancelled invoice cannot be edited");
        if (invoice.getAmountPaid().signum() > 0) throw ApiException.badRequest("Delete the recorded payments before editing this invoice");
        if (!invoice.getCompany().getId().equals(r.companyId())) throw ApiException.badRequest("The company of an issued invoice cannot be changed");
        if (FinancialYear.startYear(r.invoiceDate()) != invoice.getFinancialYear()) {
            throw ApiException.badRequest("The invoice date must stay within financial year " + FinancialYear.label(invoice.getFinancialYear()));
        }
        validateDates(r);
        invoice.setCustomer(customers.findById(r.customerId()).orElseThrow(() -> ApiException.badRequest("Customer not found")));
        apply(invoice, r, invoice.getCompany());
        invoice.setUpdatedAt(java.time.Instant.now());
        audit.log("INVOICE_UPDATED", "Invoice", id, invoice.getInvoiceNumber() + " total " + invoice.getGrandTotal());
        return mapper.toResponse(invoice);
    }

    @Transactional
    public InvoiceResponse cancel(Long id) {
        Invoice invoice = invoices.lockById(id).orElseThrow(() -> ApiException.notFound("Invoice"));
        if (invoice.getStatus() == InvoiceStatus.CANCELLED) throw ApiException.badRequest("Invoice is already cancelled");
        if (invoice.getAmountPaid().signum() > 0) throw ApiException.badRequest("Delete the recorded payments before cancelling this invoice");
        invoice.setStatus(InvoiceStatus.CANCELLED);
        invoice.setUpdatedAt(java.time.Instant.now());
        audit.log("INVOICE_CANCELLED", "Invoice", id, invoice.getInvoiceNumber());
        return mapper.toResponse(invoice);
    }

    Invoice find(Long id) { return invoices.findDetailById(id).orElseThrow(() -> ApiException.notFound("Invoice")); }

    private String nextNumber(Long companyId, int financialYear) {
        // The company row is locked by the caller, so get-or-create of the sequence cannot race.
        InvoiceSequence seq = sequences.lockFor(companyId, financialYear).orElseGet(() -> {
            InvoiceSequence created = new InvoiceSequence();
            created.setCompanyId(companyId);
            created.setFinancialYear(financialYear);
            return created;
        });
        seq.setLastNumber(seq.getLastNumber() + 1);
        sequences.save(seq);
        return FinancialYear.invoiceNumber(financialYear, seq.getLastNumber());
    }

    private void validateDates(InvoiceRequest r) {
        if (r.invoiceDate().isAfter(BusinessTime.today())) throw ApiException.badRequest("Invoice date cannot be in the future");
        if (r.invoiceDate().isBefore(GST_START)) throw ApiException.badRequest("Invoice date cannot be before 1 July 2017");
        if (r.dueDate() != null && r.dueDate().isBefore(r.invoiceDate())) throw ApiException.badRequest("Due date cannot be before the invoice date");
    }

    private void apply(Invoice invoice, InvoiceRequest r, Company company) {
        Matcher m = STATE_CODE.matcher(r.placeOfSupply());
        if (!m.find()) throw ApiException.badRequest("Place of supply must end with the state code, e.g. Odisha (21)");
        boolean interState = !m.group(1).equals(company.getStateCode());

        List<InvoiceCalculator.LineInput> inputs = r.items().stream()
            .map(it -> new InvoiceCalculator.LineInput(it.quantity(), it.rate(), it.discountPercent(), it.gstRate())).toList();
        InvoiceCalculator.Result result = InvoiceCalculator.calculate(inputs, interState);

        invoice.setInvoiceDate(r.invoiceDate());
        invoice.setDueDate(r.dueDate());
        invoice.setPlaceOfSupply(r.placeOfSupply().trim());
        invoice.setInterState(interState);
        invoice.setReverseCharge(r.reverseCharge());
        invoice.setVehicleNumber(upperOrNull(r.vehicleNumber()));
        invoice.setPoNumber(blankToNull(r.poNumber()));
        invoice.setChallanNumber(blankToNull(r.challanNumber()));
        invoice.setNotes(blankToNull(r.notes()));
        copy(r.billTo(), invoice.getBillTo());
        copy(r.shipTo(), invoice.getShipTo());

        invoice.getItems().clear();
        List<InvoiceItem> items = new ArrayList<>();
        for (int idx = 0; idx < r.items().size(); idx++) {
            ItemRequest in = r.items().get(idx);
            InvoiceCalculator.LineResult out = result.lines().get(idx);
            InvoiceItem item = new InvoiceItem();
            item.setInvoice(invoice);
            item.setLineNo(idx + 1);
            item.setDescription(in.description().trim());
            item.setHsnSac(blankToNull(in.hsnSac()));
            item.setQuantity(in.quantity().setScale(3, java.math.RoundingMode.HALF_UP));
            item.setUnit(in.unit().trim());
            item.setRate(in.rate().setScale(2, java.math.RoundingMode.HALF_UP));
            item.setDiscountPercent(in.discountPercent().setScale(2, java.math.RoundingMode.HALF_UP));
            item.setGrossAmount(out.gross());
            item.setDiscountAmount(out.discountAmount());
            item.setTaxableAmount(out.taxable());
            item.setGstRate(out.gstRate());
            item.setCgstRate(out.cgstRate());
            item.setCgstAmount(out.cgstAmount());
            item.setSgstRate(out.sgstRate());
            item.setSgstAmount(out.sgstAmount());
            item.setIgstRate(out.igstRate());
            item.setIgstAmount(out.igstAmount());
            item.setTotalAmount(out.total());
            items.add(item);
        }
        invoice.getItems().addAll(items);

        invoice.setTotalGross(result.totalGross());
        invoice.setTotalDiscount(result.totalDiscount());
        invoice.setTotalTaxable(result.totalTaxable());
        invoice.setTotalCgst(result.totalCgst());
        invoice.setTotalSgst(result.totalSgst());
        invoice.setTotalIgst(result.totalIgst());
        invoice.setRoundOff(result.roundOff());
        invoice.setGrandTotal(result.grandTotal());
        invoice.setAmountInWords(AmountInWords.of(result.grandTotal()));
        invoice.setAmountPaid(BigDecimal.ZERO.setScale(2));
        invoice.setStatus(result.grandTotal().signum() == 0 ? InvoiceStatus.PAID : InvoiceStatus.PENDING);
    }

    private static void copy(PartyDto in, Party out) {
        out.setName(in.name().trim());
        out.setGstin(upperOrNull(in.gstin()));
        out.setAddress(blankToNull(in.address()));
        out.setState(blankToNull(in.state()));
        out.setContact(blankToNull(in.contact()));
    }

    static Specification<Invoice> specification(InvoiceFilter f) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (hasText(f.invoiceNumber())) p.add(cb.like(cb.lower(root.get("invoiceNumber")), PageResponse.like(f.invoiceNumber()), '\\'));
            if (hasText(f.customerName())) {
                String like = PageResponse.like(f.customerName());
                Expression<String> customerName = root.join("customer", JoinType.INNER).get("customerName");
                p.add(cb.or(cb.like(cb.lower(root.get("billTo").get("name")), like, '\\'), cb.like(cb.lower(customerName), like, '\\')));
            }
            if (hasText(f.gstNumber())) p.add(cb.like(cb.lower(root.get("billTo").get("gstin")), PageResponse.like(f.gstNumber()), '\\'));
            if (hasText(f.vehicleNumber())) p.add(cb.like(cb.lower(root.get("vehicleNumber")), PageResponse.like(f.vehicleNumber()), '\\'));
            if (f.from() != null) p.add(cb.greaterThanOrEqualTo(root.get("invoiceDate"), f.from()));
            if (f.to() != null) p.add(cb.lessThanOrEqualTo(root.get("invoiceDate"), f.to()));
            if (f.status() != null) p.add(cb.equal(root.get("status"), f.status()));
            if (f.companyId() != null) p.add(cb.equal(root.get("company").get("id"), f.companyId()));
            return cb.and(p.toArray(new Predicate[0]));
        };
    }

    private static boolean hasText(String s) { return s != null && !s.isBlank(); }
    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String upperOrNull(String s) { String t = blankToNull(s); return t == null ? null : t.toUpperCase(); }
}
