package com.platform.user.dto;

import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;

public record SpecRequest(
    @NotBlank String specType,
    @NotBlank String specName,
    String specDetail,
    BigDecimal numericValue,
    String organization,
    String grade,
    String imageUrl
) {}
