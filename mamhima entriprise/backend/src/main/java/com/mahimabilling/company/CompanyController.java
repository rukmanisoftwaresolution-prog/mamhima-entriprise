package com.mahimabilling.company;

import java.io.IOException;
import java.util.List;
import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/companies")
public class CompanyController {
    private final CompanyRepository companies;
    private final CompanyMapper mapper;
    private final AuditService audit;

    public CompanyController(CompanyRepository companies, CompanyMapper mapper, AuditService audit) {
        this.companies = companies; this.mapper = mapper; this.audit = audit;
    }

    @GetMapping
    public List<CompanyResponse> list() {
        return companies.findAll(Sort.by("id")).stream().map(mapper::toResponse).toList();
    }

    @GetMapping("/{id}")
    public CompanyResponse get(@PathVariable Long id) { return mapper.toResponse(find(id)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse create(@Valid @RequestBody CompanyRequest request) {
        Company company = mapper.toEntity(request);
        normalize(company);
        companies.save(company);
        audit.log("COMPANY_CREATED", "Company", company.getId(), company.getCompanyName());
        return mapper.toResponse(company);
    }

    @PutMapping("/{id}") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse update(@PathVariable Long id, @Valid @RequestBody CompanyRequest request) {
        Company company = find(id);
        mapper.update(request, company);
        normalize(company);
        audit.log("COMPANY_UPDATED", "Company", id, company.getCompanyName());
        return mapper.toResponse(company);
    }

    @PostMapping("/{id}/logo") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse uploadLogo(@PathVariable Long id, @RequestParam("file") MultipartFile file) throws IOException {
        Company company = find(id);
        byte[] bytes = file.getBytes();
        ImageSupport.validate(bytes);
        company.setLogo(bytes);
        audit.log("COMPANY_LOGO_UPLOADED", "Company", id, null);
        return mapper.toResponse(company);
    }

    @DeleteMapping("/{id}/logo") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse deleteLogo(@PathVariable Long id) {
        Company company = find(id);
        company.setLogo(null);
        audit.log("COMPANY_LOGO_REMOVED", "Company", id, null);
        return mapper.toResponse(company);
    }

    @PostMapping("/{id}/signature") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse uploadSignature(@PathVariable Long id, @RequestParam("file") MultipartFile file) throws IOException {
        Company company = find(id);
        byte[] bytes = file.getBytes();
        ImageSupport.validate(bytes);
        company.setSignature(bytes);
        audit.log("COMPANY_SIGNATURE_UPLOADED", "Company", id, null);
        return mapper.toResponse(company);
    }

    @DeleteMapping("/{id}/signature") @PreAuthorize("hasRole('ADMIN')") @Transactional
    public CompanyResponse deleteSignature(@PathVariable Long id) {
        Company company = find(id);
        company.setSignature(null);
        audit.log("COMPANY_SIGNATURE_REMOVED", "Company", id, null);
        return mapper.toResponse(company);
    }

    private Company find(Long id) { return companies.findById(id).orElseThrow(() -> ApiException.notFound("Company")); }

    private static void normalize(Company c) {
        c.setCompanyName(c.getCompanyName().trim());
        c.setGstin(c.getGstin().trim().toUpperCase());
        c.setPan(upperOrNull(c.getPan()));
        c.setIfscCode(upperOrNull(c.getIfscCode()));
        c.setUpiId(blankToNull(c.getUpiId()));
        c.setAccountNumber(blankToNull(c.getAccountNumber()));
        c.setEmail(blankToNull(c.getEmail()));
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String upperOrNull(String s) { String t = blankToNull(s); return t == null ? null : t.toUpperCase(); }
}
