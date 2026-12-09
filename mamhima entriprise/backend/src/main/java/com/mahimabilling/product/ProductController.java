package com.mahimabilling.product;

import com.mahimabilling.common.ApiException;
import com.mahimabilling.common.AuditService;
import com.mahimabilling.common.PageResponse;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
@PreAuthorize("hasAnyRole('ADMIN','ACCOUNTANT')")
public class ProductController {
    private final ProductRepository products;
    private final ProductMapper mapper;
    private final AuditService audit;

    public ProductController(ProductRepository products, ProductMapper mapper, AuditService audit) {
        this.products = products; this.mapper = mapper; this.audit = audit;
    }

    @GetMapping
    public PageResponse<ProductDto> list(@RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page,
                                         @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(products.search(PageResponse.like(q),
            PageResponse.pageable(page, size, Sort.by("productName").and(Sort.by("id")))).map(mapper::toDto));
    }

    @GetMapping("/{id}")
    public ProductDto get(@PathVariable Long id) { return mapper.toDto(find(id)); }

    @PostMapping @ResponseStatus(HttpStatus.CREATED) @Transactional
    public ProductDto create(@Valid @RequestBody ProductDto dto) {
        if (products.existsByProductCodeIgnoreCase(dto.productCode().trim())) throw ApiException.conflict("Product code already exists");
        Product product = mapper.toEntity(dto);
        normalize(product);
        products.save(product);
        audit.log("PRODUCT_CREATED", "Product", product.getId(), product.getProductCode());
        return mapper.toDto(product);
    }

    @PutMapping("/{id}") @Transactional
    public ProductDto update(@PathVariable Long id, @Valid @RequestBody ProductDto dto) {
        Product product = find(id);
        if (products.existsByProductCodeIgnoreCaseAndIdNot(dto.productCode().trim(), id)) throw ApiException.conflict("Product code already exists");
        mapper.update(dto, product);
        normalize(product);
        audit.log("PRODUCT_UPDATED", "Product", id, product.getProductCode());
        return mapper.toDto(product);
    }

    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void delete(@PathVariable Long id) {
        Product product = find(id);
        products.delete(product);
        audit.log("PRODUCT_DELETED", "Product", id, product.getProductCode());
    }

    private Product find(Long id) { return products.findById(id).orElseThrow(() -> ApiException.notFound("Product")); }

    private static void normalize(Product p) {
        p.setProductName(p.getProductName().trim());
        p.setProductCode(p.getProductCode().trim());
        p.setUnit(p.getUnit().trim());
        if (p.getHsnSacCode() != null && p.getHsnSacCode().isBlank()) p.setHsnSacCode(null);
    }
}
