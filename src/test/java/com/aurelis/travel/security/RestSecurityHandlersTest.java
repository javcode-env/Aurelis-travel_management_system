package com.aurelis.travel.security;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

class RestSecurityHandlersTest {
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @Test
    void authenticationEntryPointWritesUnauthorizedApiError() throws Exception {
        RestAuthenticationEntryPoint entryPoint = new RestAuthenticationEntryPoint(jsonMapper);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/travel-requests");
        MockHttpServletResponse response = new MockHttpServletResponse();

        entryPoint.commence(request, response, new BadCredentialsException("Bad token"));

        assertEquals(401, response.getStatus());
        assertEquals("application/json", response.getContentType());
        JsonNode body = jsonMapper.readTree(response.getContentAsByteArray());
        assertNotNull(body.get("timestamp"));
        assertFalse(body.get("timestamp").asString().isBlank());
        assertEquals(401, body.get("status").asInt());
        assertEquals("Unauthorized", body.get("error").asString());
        assertEquals("Authentication is required or invalid.", body.get("message").asString());
        assertEquals("/api/v1/travel-requests", body.get("path").asString());
    }

    @Test
    void accessDeniedHandlerWritesForbiddenApiError() throws Exception {
        RestAccessDeniedHandler deniedHandler = new RestAccessDeniedHandler(jsonMapper);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/departments");
        MockHttpServletResponse response = new MockHttpServletResponse();

        deniedHandler.handle(request, response, new AccessDeniedException("Forbidden"));

        assertEquals(403, response.getStatus());
        assertEquals("application/json", response.getContentType());
        JsonNode body = jsonMapper.readTree(response.getContentAsByteArray());
        assertNotNull(body.get("timestamp"));
        assertFalse(body.get("timestamp").asString().isBlank());
        assertEquals(403, body.get("status").asInt());
        assertEquals("Forbidden", body.get("error").asString());
        assertEquals("You are not allowed to perform this operation.", body.get("message").asString());
        assertEquals("/api/v1/departments", body.get("path").asString());
    }
}
