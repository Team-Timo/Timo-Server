package com.Timo.Timo.global.config;

import com.Timo.Timo.global.auth.filter.OriginValidationFilter;
import com.Timo.Timo.global.auth.handler.JwtAuthenticationEntryPoint;
import com.Timo.Timo.global.auth.handler.OAuthFailureHandler;
import com.Timo.Timo.global.auth.filter.OAuthOriginCaptureFilter;
import com.Timo.Timo.global.auth.handler.OAuthSuccessHandler;
import com.Timo.Timo.global.auth.service.CustomOAuth2UserService;
import com.Timo.Timo.global.jwt.filter.JwtAuthenticationFilter;
import com.Timo.Timo.global.logging.MdcLoggingFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestRedirectFilter;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

  private final CustomOAuth2UserService customOAuth2UserService;
  private final OAuthSuccessHandler oAuthSuccessHandler;
  private final OAuthFailureHandler oAuthFailureHandler;
  private final JwtAuthenticationEntryPoint jwtAuthenticationEntryPoint;
  private final JwtAuthenticationFilter jwtAuthenticationFilter;
  private final CorsConfigurationSource corsConfigurationSource;
  private final OAuthOriginCaptureFilter oAuthOriginCaptureFilter;
  private final OriginValidationFilter originValidationFilter;

  private static final String[] SWAGGER_PATHS = {
      "/swagger-ui/**",
      "/swagger-ui.html",
      "/v3/api-docs/**"
  };

	@Value("${swagger.auth.username}")
	private String swaggerUsername;

	@Value("${swagger.auth.password}")
	private String swaggerPassword;

	// Swagger 화면과 API 명세 JSON은 계정을 아는 사람만 HTTP Basic 인증으로 접근한다.
	@Bean
	@Order(1)
	public SecurityFilterChain swaggerSecurityFilterChain(HttpSecurity http) throws Exception {
		http
			.securityMatcher(SWAGGER_PATHS)
			.csrf(AbstractHttpConfigurer::disable)
			.formLogin(AbstractHttpConfigurer::disable)
			.sessionManagement(session -> session
				.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.authorizeHttpRequests(authorize -> authorize.anyRequest().authenticated())
			.httpBasic(Customizer.withDefaults())
			.authenticationManager(swaggerAuthenticationManager())
			.addFilterBefore(mdcLoggingFilter(), BasicAuthenticationFilter.class);

		return http.build();
	}

	@Bean
	@Order(2)
	public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
		http
			.csrf(AbstractHttpConfigurer::disable)
			.formLogin(AbstractHttpConfigurer::disable)
			.httpBasic(AbstractHttpConfigurer::disable)
      .cors(cors -> cors.configurationSource(corsConfigurationSource))
			.sessionManagement(session -> session
				.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
			.authorizeHttpRequests(authorize -> authorize
				.requestMatchers(
          "/",
          "/login/**",
          "/oauth2/**",
          "/api/v1/auth/reissue",
          "/api/v1/auth/token",
          "/api/v1/terms",
          "/actuator/health",
                        "/actuator/prometheus"
				).permitAll()
				.anyRequest().authenticated())
        .oauth2Login(oauth2 -> oauth2
            .userInfoEndpoint(userInfo ->
                userInfo.userService(customOAuth2UserService)
            )
            .successHandler(oAuthSuccessHandler)
            .failureHandler(oAuthFailureHandler)
        )
        .exceptionHandling(exception ->
            exception.authenticationEntryPoint(jwtAuthenticationEntryPoint)
        )
        .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
        .addFilterBefore(mdcLoggingFilter(), JwtAuthenticationFilter.class)
        .addFilterBefore(oAuthOriginCaptureFilter, OAuth2AuthorizationRequestRedirectFilter.class)
        .addFilterBefore(originValidationFilter, JwtAuthenticationFilter.class);

    return http.build();
  }

  private AuthenticationManager swaggerAuthenticationManager() {
    if (!StringUtils.hasText(swaggerUsername) || !StringUtils.hasText(swaggerPassword)) {
      throw new IllegalStateException("Swagger 계정(SWAGGER_USERNAME, SWAGGER_PASSWORD)이 설정되지 않았습니다.");
    }
    PasswordEncoder passwordEncoder = PasswordEncoderFactories.createDelegatingPasswordEncoder();
    UserDetails swaggerUser = User.withUsername(swaggerUsername)
        .password(passwordEncoder.encode(swaggerPassword))
        .build();
    DaoAuthenticationProvider provider =
        new DaoAuthenticationProvider(new InMemoryUserDetailsManager(swaggerUser));
    provider.setPasswordEncoder(passwordEncoder);
    return new ProviderManager(provider);
  }

  @Bean
  public MdcLoggingFilter mdcLoggingFilter() {
    return new MdcLoggingFilter();
  }

  @Bean
  public FilterRegistrationBean<MdcLoggingFilter> mdcLoggingFilterRegistration(
      MdcLoggingFilter mdcLoggingFilter
  ) {
    FilterRegistrationBean<MdcLoggingFilter> registrationBean = new FilterRegistrationBean<>(mdcLoggingFilter);
    registrationBean.setEnabled(false);
    return registrationBean;
  }

  @Bean
  public FilterRegistrationBean<OriginValidationFilter> originValidationFilterRegistration(
      OriginValidationFilter originValidationFilter
  ) {
    FilterRegistrationBean<OriginValidationFilter> registrationBean =
        new FilterRegistrationBean<>(originValidationFilter);
    registrationBean.setEnabled(false);
    return registrationBean;
  }
}
