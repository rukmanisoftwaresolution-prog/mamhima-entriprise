package com.mahimabilling.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class LoginAttemptServiceTest {

    @Test
    void locksAfterConfiguredFailuresAndClearsOnSuccess() {
        LoginAttemptService service = new LoginAttemptService(3, 15);
        service.recordFailure("Alice");
        service.recordFailure("alice");
        assertThat(service.isLocked("ALICE")).isFalse();
        service.recordFailure("alice");
        assertThat(service.isLocked("alice")).isTrue();
        assertThat(service.isLocked("bob")).isFalse();
        service.recordSuccess("alice");
        assertThat(service.isLocked("alice")).isFalse();
    }
}
