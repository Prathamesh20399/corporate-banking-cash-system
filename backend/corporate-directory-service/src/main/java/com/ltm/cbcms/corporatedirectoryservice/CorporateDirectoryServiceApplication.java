package com.ltm.cbcms.corporatedirectoryservice;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;

@EnableFeignClients
@SpringBootApplication
public class CorporateDirectoryServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(CorporateDirectoryServiceApplication.class, args);
    }

}
