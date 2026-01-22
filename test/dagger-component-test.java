package test.example;

import dagger.Component;

/**
 * 這是一個 Dagger 的 @Component，應該被識別
 */
@Component(modules = TestModule.class)
public interface TestComponent {
    TestService testService();
}
