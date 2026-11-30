package com.aurelis.travel.security;

import tools.jackson.databind.json.JsonMapper;
import com.aurelis.travel.common.ApiError;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Instant;

@Component
public class RestAccessDeniedHandler implements AccessDeniedHandler {
    private final JsonMapper jsonMapper;
    public RestAccessDeniedHandler(JsonMapper jsonMapper) { this.jsonMapper = jsonMapper; }

    @Override
    public void handle(HttpServletRequest request, HttpServletResponse response, AccessDeniedException exception)
            throws IOException, ServletException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json");
        jsonMapper.writeValue(response.getOutputStream(), new ApiError(Instant.now(), 403, "Forbidden",
                "You are not allowed to perform this operation.", request.getRequestURI()));
    }
}
