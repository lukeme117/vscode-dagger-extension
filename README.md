# Google Dagger Stub Generator - VS Code Extension

[![Version](https://img.shields.io/badge/version-2.3.0-blue.svg)](https://github.com/your-repo/vscode-dagger-extension)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 📋 Introduction

This VS Code extension solves a common problem with the Google Dagger dependency injection framework: **IDEs cannot recognize auto-generated `DaggerXXX` classes**.

When you use `DaggerConfigComponent.create()`, the IDE shows an error because this class doesn't exist before compilation. This extension automatically generates stub classes for all `@Component` interfaces, allowing the IDE to correctly recognize and provide autocomplete functionality.

**But that's just the beginning!** This extension provides a comprehensive set of developer tools to enhance your Dagger development experience.

---

## ✨ Features

### 🎯 Core Features

- **🔍 Auto-scanning**: Automatically scans all interfaces annotated with `@Component` and `@Subcomponent` in your project
- **🎯 Auto-generation**: Automatically generates corresponding `DaggerXXX` stub classes with full support for:
  - `create()` static methods
  - `builder()` static methods
  - `Builder` inner classes
  - `@Component.Factory` interfaces with parameter support
- **🔄 Real-time updates**: Monitors file changes and automatically updates stub classes
- **🛡️ Security mechanism**: Intelligently distinguishes Google Dagger from Spring Boot `@Component` annotations
- **🌐 Internationalization**: Full support for English and Traditional Chinese with real-time language switching

### 🧭 Navigation & Code Intelligence

- **📍 Jump Navigation**: 
  - Click on `@Inject` fields to navigate directly to their providing `@Provides` or `@Binds` methods
  - Navigate to `@Qualifier` definitions and `@MapKey` multibinding collections
  - Go to generated stub classes via CodeLens links

- **💡 Rich Hover Information**:
  - Hover over `@Inject` variables to see:
    - **Scope** (`@Singleton` or custom scopes)
    - **Source Module** (which module provides this dependency)
    - **Binding Type** (`@Provides`, `@Binds`, or constructor injection)
    - **Multibinding** status
    - **Qualifier** values
  - Hover over `@Qualifier` annotations to see their definitions
  - Hover over `@MapKey` annotations to see multibinding collections

- **🔍 CodeLens Integration**: 
  - Inline links to generated stub classes
  - Quick navigation to component implementations

### 🌳 Dependency Tree Visualization

- **Dagger Explorer** (Sidebar TreeView):
  - Visualize all Components and Subcomponents in your project
  - Expand to view:
    - **Modules** used by each component
    - **Dependencies** between components
    - **Provided Types** (all types provided by the component)
    - **Component Methods** (public API)
  - Click nodes to navigate to their definitions
  - Real-time updates when files change

### 🚀 Quick Boilerplate Generation

- **Right-click Context Menu**: 
  - Right-click on any interface → "Create Dagger Component"
  - Right-click on any interface → "Create Dagger Subcomponent"
  - Right-click on any class → "Create Dagger Module"
- **Smart Templates**: Automatically generates:
  - Package declarations
  - Import statements
  - Annotation configurations
  - Basic structure with TODO comments (i18n-aware)

### 🎨 Hilt Support

- **Automatic Hilt Detection**: 
  - Identifies `@HiltAndroidApp` and `@AndroidEntryPoint` annotations
  - Automatically generates stubs for Hilt-generated classes (e.g., `DaggerHiltXXX`)
- **Hilt-aware Analysis**: Understands Hilt-specific patterns and dependencies

### 🔧 Advanced Analysis

- **Qualifier & MapKey Analysis**:
  - Extracts and displays qualifier values
  - Identifies multibinding collections
  - Provides navigation to definitions

- **Binding Analysis**:
  - Analyzes `@Provides` methods
  - Analyzes `@Binds` methods
  - Analyzes constructor injection
  - Tracks binding sources and scopes

- **Error Diagnosis**:
  - Detects missing bindings
  - Suggests `@Provides` / `@Module` examples
  - Provides helpful error messages

### 🛠️ Technical Excellence

- **Robust Parsing**: 
  - Uses `java-parser` for accurate AST-based code analysis
  - Graceful fallback to regex parsing if `java-parser` is unavailable
  - Handles complex Java syntax (generics, annotations, multi-line signatures)

- **Performance Optimized**:
  - Incremental updates (only regenerates changed components)
  - Efficient file watching
  - Smart caching of analysis results

---

## 🚀 Installation

### Method 1: Install from VSIX Package

1. Download the latest `.vsix` file from [Releases](https://github.com/your-repo/vscode-dagger-extension/releases)
2. Open VS Code command palette (`Ctrl+Shift+P` or `Cmd+Shift+P` on Mac)
3. Run "Extensions: Install from VSIX..."
4. Select the downloaded `.vsix` file

### Method 2: Install from Source (Development Mode)

1. Clone or download this repository
2. Open a terminal and navigate to the extension directory:
```bash
cd vscode-dagger-extension
```

3. Install dependencies:
```bash
npm install
```

4. Compile the extension:
```bash
npm run compile
```

5. In VS Code, press `F5` to launch the extension development host

### Method 3: Package and Install

1. Install `vsce` (VS Code Extension Manager):
```bash
npm install -g @vscode/vsce
```

2. Package the extension:
```bash
cd vscode-dagger-extension
npm run package
```

3. Install the generated `.vsix` file in VS Code

---

## ⚙️ Configuration Options

You can configure the following options in VS Code settings (`settings.json`):

```json
{
  "daggerStubGenerator.enabled": true,              // Enable/disable extension
  "daggerStubGenerator.stubDirectory": ".dagger-stubs",  // Stub class directory
  "daggerStubGenerator.autoGenerate": true,        // Auto-generate stubs
  "daggerStubGenerator.watchPattern": "**/*Component.java",  // File pattern to watch
  "daggerStubGenerator.language": "auto"           // Extension language: "auto" (use VS Code language), "en", or "zh-TW"
}
```

**Note**: The `language` setting supports real-time updates. When you change the language setting, the extension will automatically update without requiring a window reload.

---

## 📖 Usage

### Automatic Mode (Recommended)

After the extension starts, it will automatically:
1. Scan all `@Component` and `@Subcomponent` interfaces in your project
2. Generate corresponding stub classes
3. Monitor file changes and automatically update
4. Provide hover information, navigation, and tree view

### Manual Commands

Use the command palette (`Ctrl+Shift+P` or `Cmd+Shift+P`) to access:

- **Dagger: Generate Stubs** - Manually trigger stub generation
- **Dagger: Reload Project** - Reload the project and regenerate all stubs
- **Create Dagger Component** - Generate a new Component template
- **Create Dagger Subcomponent** - Generate a new Subcomponent template
- **Create Dagger Module** - Generate a new Module template
- **Refresh Dagger Explorer** - Refresh the dependency tree view

### Using the Dagger Explorer

1. Open the **Dagger Explorer** in the sidebar (look for the Dagger icon)
2. Browse all Components in your project
3. Expand nodes to see Modules, Dependencies, and Provided Types
4. Click on any node to navigate to its definition

### Navigation Features

- **Jump to Provider**: 
  - Place your cursor on an `@Inject` field
  - Press `F12` (Go to Definition) or `Ctrl+Click`
  - Navigate directly to the `@Provides` or `@Binds` method

- **Hover Information**:
  - Hover over `@Inject` fields to see binding details
  - Hover over `@Qualifier` annotations to see their definitions

---

## 📁 Generated File Structure

Assuming you have the following Component:

```java
package arc.ignis.lin;

@Component(modules = ConfigModule.class)
public interface ConfigComponent {
    ConfigService configService();
}
```

The extension will generate in `.dagger-stubs/arc/ignis/lin/` directory:

```
.dagger-stubs/
└── arc/
    └── ignis/
        └── lin/
            └── DaggerConfigComponent.java
```

The generated stub class includes:
- `create()` static method
- `builder()` static method
- `Builder` inner class
- `Factory` interface (if `@Component.Factory` is present)

### Example Generated Stub

```java
package arc.ignis.lin;

import dagger.Component;
import javax.inject.Provider;

public final class DaggerConfigComponent implements ConfigComponent {
    private DaggerConfigComponent() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }

    public static ConfigComponent create() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }

    public static Builder builder() {
        return new Builder();
    }

    public static final class Builder {
        private Builder() {}

        public Builder configModule(ConfigModule configModule) {
            throw new UnsupportedOperationException("This is a stub class for IDE support only.");
        }

        public ConfigComponent build() {
            throw new UnsupportedOperationException("This is a stub class for IDE support only.");
        }
    }

    @Override
    public ConfigService configService() {
        throw new UnsupportedOperationException("This is a stub class for IDE support only.");
    }
}
```

---

## 🔧 How It Works

### 1. Scanning Phase
- Parses Java files to find all interfaces annotated with `@Component` and `@Subcomponent`
- Uses `java-parser` for accurate AST-based parsing (with regex fallback)
- Extracts package names, class names, methods, modules, and dependencies

### 2. Security Check
Verifies the use of Google Dagger's `dagger.Component` by checking:
- ✅ `import dagger.Component;` statement
- ✅ `import dagger.*;` wildcard import
- ✅ Fully qualified name `@dagger.Component`
- ❌ Excludes `org.springframework.stereotype.Component` (Spring Boot)
- ❌ Excludes other non-Google Dagger `@Component` annotations

This ensures that even if the project uses both Google Dagger and Spring Boot, it can correctly identify Google Dagger Components.

### 3. Analysis Phase
- Extracts Component metadata (package, methods, modules, dependencies)
- Analyzes `@Component.Factory` interfaces and their method signatures
- Identifies Subcomponents and their parent relationships
- Analyzes bindings (`@Provides`, `@Binds`, constructor injection)
- Extracts qualifiers and map keys

### 4. Generation Phase
- Generates corresponding stub classes based on analysis results
- Includes all public methods and factory methods
- Preserves package structure
- Adds proper imports and annotations

### 5. Monitoring Phase
- Monitors file changes using VS Code's file watcher
- Automatically updates stubs when Components are modified
- Refreshes hover information and tree view

---

## 🎨 Feature Showcase

### Hover Information

Hover over an `@Inject` field:

```java
@Inject
MyService service;  // ← Hover here
```

**Displays**:
- **Provided by**: `@Provides` method in `AppModule`
- **Scope**: `@Singleton`
- **Binding Type**: `@Provides`
- **Module**: `AppModule`
- **Qualifier**: `@Named("production")`

### Navigation

Click on `@Inject` field → Navigate to provider:

```java
@Inject
MyService service;  // ← Ctrl+Click or F12
```

**Jumps to**:
```java
@Module
public class AppModule {
    @Provides
    @Singleton
    MyService provideMyService() {  // ← Lands here
        return new MyServiceImpl();
    }
}
```

### Dagger Explorer

Visualize your dependency graph:

```
📦 Dagger Explorer
├── 📦 AppComponent
│   ├── 📁 Modules (2)
│   │   ├── AppModule
│   │   └── NetworkModule
│   ├── 🔗 Dependencies (1)
│   │   └── DatabaseComponent
│   └── 📋 Provided Types (5)
│       ├── MyService
│       ├── ApiClient
│       └── ...
└── 📦 ActivityComponent
    └── ...
```

---

## ⚠️ Important Notes

- **Stub Classes are IDE-only**: Generated stub classes are only for IDE recognition; actual execution still requires the implementation classes generated by the Google Dagger compiler
- **UnsupportedOperationException**: Methods in stub classes will throw `UnsupportedOperationException`, which is normal and expected
- **Git Ignore**: It is recommended to add the `.dagger-stubs` directory to `.gitignore` and not commit it to version control
- **Source Path**: Make sure `.dagger-stubs` is added to your Java project's source path in `.vscode/settings.json`:

```json
{
  "java.project.sourcePaths": [
    "src",
    ".dagger-stubs"
  ]
}
```

---

## 🐛 Troubleshooting

### Issue: Stub classes are not automatically generated

**Solution**:
1. Check if `daggerStubGenerator.enabled` is `true` in settings
2. Check if `daggerStubGenerator.autoGenerate` is `true`
3. Manually execute the "Dagger: Generate Stubs" command
4. Check the Output panel for error messages

### Issue: IDE still shows errors

**Solution**:
1. Confirm stub classes are correctly generated in the `.dagger-stubs` directory
2. Add the `.dagger-stubs` directory to the Java project's source path (see above)
3. Reload the VS Code window (`Ctrl+Shift+P` → "Developer: Reload Window")
4. If using Java Language Server, you might need to restart it

### Issue: Navigation doesn't work

**Solution**:
1. Ensure the Java extension is installed and enabled
2. Check that the source files are properly indexed
3. Try reloading the window

### Issue: Dagger Explorer is empty

**Solution**:
1. Click the refresh button in the Dagger Explorer toolbar
2. Run "Dagger: Generate Stubs" command
3. Ensure your Components are properly annotated with `@Component` from `dagger.Component`

---

## 📝 Example Usage

### Before Using This Extension

```java
// ❌ IDE shows error: "Cannot resolve symbol 'DaggerConfigComponent'"
ConfigComponent component = DaggerConfigComponent.create();
ConfigService service = component.configService();
```

### After Using This Extension

```java
// ✅ IDE recognizes DaggerConfigComponent with full autocomplete!
ConfigComponent component = DaggerConfigComponent.create();
ConfigService service = component.configService();
```

### With Hover Information

```java
@Inject
ConfigService service;  // ← Hover to see: Provided by AppModule, @Singleton
```

### With Navigation

```java
@Inject
ConfigService service;  // ← Ctrl+Click to jump to @Provides method
```

---

## 🌐 Internationalization

This extension supports multiple languages:

- **English** (default)
- **Traditional Chinese (繁體中文)**

The language can be set in VS Code settings:

```json
{
  "daggerStubGenerator.language": "auto"  // or "en" or "zh-TW"
}
```

When set to `"auto"`, the extension will use VS Code's current language setting. Language changes take effect immediately without requiring a window reload.

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit Issues and Pull Requests.

### Development Setup

1. Fork the repository
2. Clone your fork
3. Install dependencies: `npm install`
4. Make your changes
5. Test your changes: `npm run compile`
6. Submit a Pull Request

---

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details

---

## 🙏 Acknowledgments

- Built with [VS Code Extension API](https://code.visualstudio.com/api)
- Uses [java-parser](https://github.com/java-parser/java-parser) for robust Java code analysis
- Inspired by the Dagger community's need for better IDE support

---

## 📚 Related Resources

- [Google Dagger Documentation](https://dagger.dev/)
- [Dagger GitHub Repository](https://github.com/google/dagger)
- [VS Code Extension API](https://code.visualstudio.com/api)

---

**Made with ❤️ for the Dagger community**
