package com.ltm.cbcms.identityservice.config;

import com.ltm.cbcms.identityservice.security.InternalServiceTokenFilter;
import com.ltm.cbcms.identityservice.security.JwtAuthFilter;
import com.ltm.cbcms.identityservice.security.JwtService;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    // --------------------------------------------------
    // INTERNAL SERVICE AUTHENTICATION
    // --------------------------------------------------

    @Bean
    @Order(1)
    public SecurityFilterChain internalServiceFilterChain(
            HttpSecurity http,
            InternalServiceTokenFilter internalTokenFilter)
            throws Exception {

        http
                .securityMatcher(
                        "/internal/v1/corporate-admins/**"
                )
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s ->
                        s.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )
                .authorizeHttpRequests(a -> a
                        .requestMatchers(
                                HttpMethod.POST,
                                "/internal/v1/corporate-admins/provision"
                        ).hasAuthority("ROLE_INTERNAL_SERVICE")
                        .anyRequest().denyAll()
                )
                .exceptionHandling(e ->
                        e.authenticationEntryPoint(
                                new HttpStatusEntryPoint(
                                        HttpStatus.UNAUTHORIZED
                                )
                        )
                )
                .addFilterBefore(
                        internalTokenFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // --------------------------------------------------
    // EXISTING JWT AUTHENTICATION
    // --------------------------------------------------

    @Bean
    @Order(2)
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtService jwtService)
            throws Exception {

        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s ->
                        s.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )
                .authorizeHttpRequests(a -> a
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/v1/auth/session"
                        ).permitAll()
                        .requestMatchers(
                                "/actuator/health",
                                "/error"
                        ).permitAll()
                        .anyRequest().authenticated()
                )
                .exceptionHandling(e ->
                        e.authenticationEntryPoint(
                                new HttpStatusEntryPoint(
                                        HttpStatus.UNAUTHORIZED
                                )
                        )
                )
                .addFilterBefore(
                        new JwtAuthFilter(jwtService),
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // --------------------------------------------------
    // PASSWORD ENCODER
    // --------------------------------------------------

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }


    @Bean
    public FilterRegistrationBean<InternalServiceTokenFilter>
    internalTokenFilterRegistration(
            InternalServiceTokenFilter filter) {

        FilterRegistrationBean<InternalServiceTokenFilter> registration =
                new FilterRegistrationBean<>(filter);

        registration.setEnabled(false);

        return registration;
    }
}