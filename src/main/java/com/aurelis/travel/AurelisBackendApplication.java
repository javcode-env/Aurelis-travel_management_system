package com.aurelis.travel;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class AurelisBackendApplication {

    public static void main(String[] args) {
        SpringApplication.run(AurelisBackendApplication.class, args);
    }

}
