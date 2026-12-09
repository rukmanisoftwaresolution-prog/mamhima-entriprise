package com.mahimabilling.product;

import java.math.BigDecimal;
import jakarta.validation.constraints.*;

public record ProductDto(
    Long id,
    @NotBlank @Size(max = 200) String productName,
    @NotBlank @Size(max = 50) String productCode,
    @Pattern(regexp = "^$|^[0-9]{4,8}$", message = "HSN/SAC must be 4-8 digits") String hsnSacCode,
    @Size(max = 1000) String description,
    @NotBlank @Size(max = 20) String unit,
    @NotNull @DecimalMin("0.00") @DecimalMax("100.00") @Digits(integer = 3, fraction = 2) BigDecimal gstRate,
    @NotNull @DecimalMin("0.00") @Digits(integer = 15, fraction = 2) BigDecimal defaultRate
) {}
