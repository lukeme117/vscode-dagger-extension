package test.example;

import dagger.Component;
import android.content.Context;

/**
 * 測試 Dagger Component 帶有 Factory 的情況
 */
@Component(modules = TestModule.class)
public interface TestComponent {
    TestService testService();

    @Component.Factory
    interface Factory {
        // 測試帶參數的 create 方法
        TestComponent create(@BindsInstance Context context);
    }
}
