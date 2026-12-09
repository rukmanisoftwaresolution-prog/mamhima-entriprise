package com.mahimabilling.company;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;

@Mapper
public interface CompanyMapper {
    @Mapping(target = "logoDataUrl", source = "logo", qualifiedByName = "dataUrl")
    @Mapping(target = "signatureDataUrl", source = "signature", qualifiedByName = "dataUrl")
    CompanyResponse toResponse(Company company);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "logo", ignore = true)
    @Mapping(target = "signature", ignore = true)
    Company toEntity(CompanyRequest request);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "logo", ignore = true)
    @Mapping(target = "signature", ignore = true)
    void update(CompanyRequest request, @MappingTarget Company company);

    @Named("dataUrl")
    default String dataUrl(byte[] image) { return ImageSupport.toDataUrl(image); }
}
