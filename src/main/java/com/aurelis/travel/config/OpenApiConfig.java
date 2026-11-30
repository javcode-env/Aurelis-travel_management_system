package com.aurelis.travel.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI aurelisTravelOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Aurelis Travel API")
                        .version("v1")
                        .description("API for Aurelis Travel services."))
                .components(new Components()
                        .addSecuritySchemes("bearerAuth", new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .in(SecurityScheme.In.HEADER)
                                .name("Authorization")));
    }

    @Bean
    public OpenApiCustomizer commonErrorResponses() {
        return openApi -> {
            Schema<?> errorSchema = new Schema<>()
                    .type("object")
                    .addProperty("timestamp", new StringSchema().format("date-time"))
                    .addProperty("status", new IntegerSchema())
                    .addProperty("error", new StringSchema())
                    .addProperty("message", new StringSchema())
                    .addProperty("path", new StringSchema());
            openApi.getComponents().addSchemas("ApiError", errorSchema);
            openApi.getPaths().values().forEach(path -> path.readOperations().forEach(operation -> {
                ApiResponses responses = operation.getResponses();
                for (String status : List.of("400", "401", "403", "404", "405", "409", "415", "500")) {
                    responses.addApiResponse(status, new io.swagger.v3.oas.models.responses.ApiResponse()
                            .description(errorDescription(status))
                            .content(new Content().addMediaType("application/json",
                                    new MediaType().schema(new Schema<>().$ref("#/components/schemas/ApiError")))));
                }
            }));
            addResponse(openApi, "/api/v1/expense-claims/{claimId}/submit", true, "422",
                    "Policy BLOCK findings prevent submission; the claim remains a draft.",
                    "#/components/schemas/ExpensePolicyEvaluationResponse");
            addResponse(openApi, "/api/v1/expense-entries/{entryId}/receipt", true, "413",
                    "Receipt upload exceeds the configured request or file size limit.", "#/components/schemas/ApiError");
        };
    }

    private static void addResponse(OpenAPI openApi, String path, boolean post, String status,
                                    String description, String schemaRef) {
        if (openApi.getPaths().get(path) == null) return;
        var operation = post ? openApi.getPaths().get(path).getPost() : openApi.getPaths().get(path).getGet();
        if (operation == null) return;
        operation.getResponses().addApiResponse(status, new io.swagger.v3.oas.models.responses.ApiResponse()
                .description(description)
                .content(new Content().addMediaType("application/json", new MediaType().schema(new Schema<>().$ref(schemaRef)))));
    }

    private static String errorDescription(String status) {
        return switch (status) {
            case "400" -> "Validation or business rule error";
            case "401" -> "Authentication required or invalid";
            case "403" -> "Operation not authorized";
            case "404" -> "Resource not found";
            case "405" -> "HTTP method not allowed";
            case "409" -> "Duplicate resource or invalid workflow";
            case "415" -> "Unsupported media type";
            default -> "Unexpected server error";
        };
    }
}
