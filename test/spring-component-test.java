package test.example;

import org.springframework.stereotype.Component;

/**
 * 這是一個 Spring Boot 的 @Component，不應該被識別為 Dagger Component
 */
@Component
public class SpringService {
    // 這不應該被掃描器識別
}
