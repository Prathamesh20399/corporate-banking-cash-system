package com.ltm.cbcms.identityservice;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.List;

public class PasswordHashCheck {

    public static void main(String[] args) {

        BCryptPasswordEncoder encoder =
                new BCryptPasswordEncoder();

        String password = "Dev@12345";

        // Paste the stored BCrypt hash locally.
        List<String> storedHash = List.of("$2a$10$IzALLMO5wlAXFrXuvInvjuXMtK3HM9YyTL6Z.oEZiXeS9BnBDHjsu",
                                            "$2a$10$zOe8a/uisjVx2TVLIT.I1Of/dOJAKBitDmYbJ5.YlyNguZYh4IGrS"
                                            );

        for(String hash: storedHash){
            boolean matches = encoder.matches(
                    password,
                    hash
            );

            System.out.println(
                    "Password matches: " + matches
            );
        }

    }
}