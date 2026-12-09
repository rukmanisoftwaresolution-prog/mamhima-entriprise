package com.mahimabilling.product;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper
public interface ProductMapper {
    ProductDto toDto(Product product);

    @Mapping(target = "id", ignore = true)
    Product toEntity(ProductDto dto);

    @Mapping(target = "id", ignore = true)
    void update(ProductDto dto, @MappingTarget Product product);
}
