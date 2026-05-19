package com.fooddelivery.orderservice.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public class AssignDriverRequest {

    @NotNull
    private UUID driverId;

    public UUID getDriverId() {
        return driverId;
    }

    public void setDriverId(UUID driverId) {
        this.driverId = driverId;
    }
}
