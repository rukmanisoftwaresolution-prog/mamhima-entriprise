package com.mahimabilling.customer;

import java.math.BigDecimal;
import java.util.List;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.PageResponse;
import com.mahimabilling.customer.CustomerDto.AddressDto;
import com.mahimabilling.invoice.InvoiceDtos.InvoiceSummary;
import com.mahimabilling.invoice.InvoiceMapper;
import com.mahimabilling.invoice.InvoiceRepository;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/customers")
@PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
public class CustomerController {
    private final CustomerRepository customers;
    private final InvoiceRepository invoices;
    private final InvoiceMapper invoiceMapper;
    private final AuditService audit;

    public CustomerController(CustomerRepository customers, InvoiceRepository invoices, InvoiceMapper invoiceMapper, AuditService audit) {
        this.customers = customers; this.invoices = invoices; this.invoiceMapper = invoiceMapper; this.audit = audit;
    }

    public record CustomerProfile(CustomerDto customer, long invoiceCount, BigDecimal totalInvoiced, BigDecimal totalReceived,
                                  BigDecimal outstanding, List<InvoiceSummary> recentInvoices) {}

    @GetMapping @Transactional(readOnly = true)
    public PageResponse<CustomerDto> list(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(customers.search(PageResponse.like(q),
            PageResponse.pageable(page, size, Sort.by("customerName").and(Sort.by("id")))).map(this::toDto));
    }

    @GetMapping("/{id}") @Transactional(readOnly = true)
    public CustomerDto get(@PathVariable Long id) { return toDto(find(id)); }

    @GetMapping("/{id}/profile") @Transactional(readOnly = true)
    public CustomerProfile profile(@PathVariable Long id) {
        Customer customer = find(id);
        BigDecimal invoiced = invoices.totalInvoicedByCustomer(id);
        BigDecimal received = invoices.totalReceivedByCustomer(id);
        BigDecimal outstanding = customer.getOpeningBalance().add(invoiced).subtract(received);
        List<InvoiceSummary> recent = invoices.findTop5ByCustomerIdOrderByInvoiceDateDescIdDesc(id).stream().map(invoiceMapper::toSummary).toList();
        return new CustomerProfile(toDto(customer), invoices.countActiveByCustomer(id), invoiced, received, outstanding, recent);
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
    public CustomerDto create(@Valid @RequestBody CustomerDto dto) {
        if (customers.existsByCustomerCodeIgnoreCase(dto.customerCode().trim())) throw ApiException.conflict("Customer code already exists");
        Customer customer = new Customer();
        apply(dto, customer);
        customers.save(customer);
        audit.log("CUSTOMER_CREATED", "Customer", customer.getId(), customer.getCustomerCode());
        return toDto(customer);
    }

    @PutMapping("/{id}") @Transactional
    public CustomerDto update(@PathVariable Long id, @Valid @RequestBody CustomerDto dto) {
        Customer customer = find(id);
        customers.findByCustomerCodeIgnoreCase(dto.customerCode().trim()).filter(c -> !c.getId().equals(id))
            .ifPresent(c -> { throw ApiException.conflict("Customer code already exists"); });
        apply(dto, customer);
        audit.log("CUSTOMER_UPDATED", "Customer", id, customer.getCustomerCode());
        return toDto(customer);
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void delete(@PathVariable Long id) {
        Customer customer = find(id);
        if (invoices.existsByCustomerId(id)) throw ApiException.conflict("This customer has invoices and cannot be deleted");
        customers.delete(customer);
        audit.log("CUSTOMER_DELETED", "Customer", id, customer.getCustomerCode());
    }

    private Customer find(Long id) { return customers.findById(id).orElseThrow(() -> ApiException.notFound("Customer")); }

    private void apply(CustomerDto d, Customer c) {
        c.setCustomerName(d.customerName().trim());
        c.setCompanyName(blankToNull(d.companyName()));
        c.setCustomerCode(d.customerCode().trim());
        c.setGstNumber(upperOrNull(d.gstNumber()));
        c.setPanNumber(upperOrNull(d.panNumber()));
        c.setContactPerson(blankToNull(d.contactPerson()));
        c.setMobileNumber(blankToNull(d.mobileNumber()));
        c.setAlternateMobileNumber(blankToNull(d.alternateMobileNumber()));
        c.setEmail(blankToNull(d.email()));
        c.setCreditLimit(d.creditLimit());
        c.setCreditDays(d.creditDays());
        c.setOpeningBalance(d.openingBalance());
        applyAddress(c, CustomerAddress.Type.BILLING, d.billingAddress());
        applyAddress(c, CustomerAddress.Type.SHIPPING, d.shippingAddress());
    }

    private void applyAddress(Customer customer, CustomerAddress.Type type, AddressDto dto) {
        CustomerAddress address = customer.address(type);
        if (address == null) {
            address = new CustomerAddress();
            address.setCustomer(customer);
            address.setType(type);
            customer.getAddresses().add(address);
        }
        AddressDto a = dto == null ? new AddressDto(null, null, null, null, null) : dto;
        address.setLine(blankToNull(a.line()));
        address.setCity(blankToNull(a.city()));
        address.setDistrict(blankToNull(a.district()));
        address.setState(blankToNull(a.state()));
        address.setPinCode(blankToNull(a.pinCode()));
    }

    private CustomerDto toDto(Customer c) {
        return new CustomerDto(c.getId(), c.getCustomerName(), c.getCompanyName(), c.getCustomerCode(), c.getGstNumber(), c.getPanNumber(),
            c.getContactPerson(), c.getMobileNumber(), c.getAlternateMobileNumber(), c.getEmail(),
            toDto(c.address(CustomerAddress.Type.BILLING)), toDto(c.address(CustomerAddress.Type.SHIPPING)),
            c.getCreditLimit(), c.getCreditDays(), c.getOpeningBalance());
    }

    private static AddressDto toDto(CustomerAddress a) {
        return a == null ? new AddressDto(null, null, null, null, null) : new AddressDto(a.getLine(), a.getCity(), a.getDistrict(), a.getState(), a.getPinCode());
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String upperOrNull(String s) { String t = blankToNull(s); return t == null ? null : t.toUpperCase(); }
}
