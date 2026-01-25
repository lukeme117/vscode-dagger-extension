# Google Dagger Stub Generator - VS Code Extension

[![Version](https://img.shields.io/badge/version-2.4.6-blue.svg)](https://github.com/lukeme117/vscode-dagger-extension)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

## 📋 Introduction

This VS Code extension solves a common problem with the Google Dagger dependency injection framework: **IDEs cannot recognize auto-generated `DaggerXXX` classes**.

When you use `DaggerConfigComponent.create()`, the IDE shows an error because this class doesn't exist before compilation. This extension automatically generates stub classes for all `@Component` interfaces, allowing the IDE to correctly recognize and provide autocomplete functionality.

**But that's just the beginning!** This extension provides a comprehensive set of developer tools to enhance your Dagger development experience, including advanced error diagnosis, interactive dependency graphs, and intelligent code navigation.

---

## ✨ Features

### 🎯 Core Features

- **🔍 Auto-Scan**: Automatically scans all interfaces annotated with `@Component` and `@Subcomponent` in your project
- **🎯 Auto-Generate**: Automatically generates corresponding `DaggerXXX` stub classes with full support for:
  - `create()` static method
  - `builder()` static method
  - `Builder` inner class
  - `@Component.Factory` interface with parameters
- **🔄 Real-time Updates**: Watches file changes and automatically updates stub classes
- **🛡️ Safety Mechanism**: Intelligently distinguishes between Google Dagger and Spring Boot's `@Component` annotations
- **🌐 Internationalization**: Full support for English and Traditional Chinese with instant language switching
- **📝 Code Snippets**: Quick templates with bilingual educational comments for Module, Component, Subcomponent, @Provides, and @Binds
- **🔧 Build Tool Auto-Configuration**: Automatically detects Gradle/Maven and configures generated sources paths in VS Code settings
- **✍️ Spell Checking**: CSpell integration with custom Dagger dictionary to prevent false positives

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
    - **Modules** used by each component (with binding method names)
    - **Dependencies** between components
    - **Provided Types** (all types provided by the component)
    - **Component Methods** (public API)
  - **Search & Filter**:
    - Search by type name, module name, or scope
    - Filter by scope (Singleton, No Scope, etc.)
    - Filter to show only Hilt components
    - Filter to show only components with problems
  - **Rich Node Information**:
    - Display provided type count and scope on component nodes
    - Indicate Hilt components with special icons
    - Highlight components with missing bindings or other issues
  - Click nodes to navigate to their definitions
  - Real-time updates when files change
  - Collapsible groups for better organization

- **Interactive Dependency Graph** (Editor Webview Panel):
  - Visualize complete dependency relationships using **Mermaid.js** for professional diagrams
  - **Multiple Layout Options**: Top-Down, Left-Right, and more for optimal viewing
  - **Export Functionality**: Save graph as Markdown or PNG image for documentation
  - **Node Types**: Components, Modules, Bindings, and Types
  - **Edge Types**: Component-Module, Component-Dependency, Module-Binding, Binding-Dependency
  - **Interactive Features**:
    - Pan and zoom for navigation
    - Search and filter nodes by type
    - Filter primitive types for cleaner views
    - Click nodes to jump to source code
    - Refresh to update graph data
  - Open from Dagger Explorer toolbar or command palette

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

- **Advanced Error Diagnosis & Quick Fix**:
  - **Error Detection**:
    - Missing bindings (with @BindsInstance and @Inject constructor checks)
    - Duplicate bindings (excluding Multibindings)
    - Scope incompatibility (Component scope vs. Binding scope)
    - Circular dependencies between Components
  - **Smart Filtering**:
    - Ignores Members Injection methods (void return types)
    - Ignores Subcomponent Factory methods
    - Ignores Builder/Factory (Component's own parts)
    - Scans stub directory to avoid false positives
  - **Quick Fix Actions**:
    - **Create @Provides method**: One-click generation of @Provides method
    - **Create @Binds method**: One-click generation of @Binds method
    - **Create new Module**: Generate a new Module class with the binding
    - **Remove duplicate binding**: Delete duplicate binding methods
    - **Remove incompatible scope**: Remove scope annotations causing conflicts
    - **Add Subcomponent to Module**: Automatically add Subcomponent to Module's subcomponents parameter
  - **Visual Indicators**: Errors and warnings displayed in VS Code Problems panel
  - **Context-Aware**: Provides appropriate fixes based on error type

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

### Method 1: Install from VS Code Marketplace (Recommended)

1. Open VS Code
2. Go to Extensions view (`Ctrl+Shift+X` or `Cmd+Shift+X` on Mac)
3. Search for "Google Dagger Stub Generator" or "Dagger Stub Generator"
4. Click "Install"

### Method 2: Install from VSIX Package

1. Download the latest `.vsix` file from [Releases](https://github.com/lukeme117/vscode-dagger-extension/releases)
2. Open VS Code command palette (`Ctrl+Shift+P` or `Cmd+Shift+P` on Mac)
3. Run "Extensions: Install from VSIX..."
4. Select the downloaded `.vsix` file

### Method 3: Install from Source (Development Mode)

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

### Method 4: Package and Install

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
1. **Detect build tool** (Gradle/Maven) and configure generated sources paths
2. Scan all `@Component` and `@Subcomponent` interfaces in your project
3. Generate corresponding stub classes
4. Monitor file changes and automatically update
5. Provide hover information, navigation, and tree view

### Build Tool Auto-Configuration

The extension automatically detects your project's build tool (Gradle or Maven) and configures the generated sources paths in VS Code's Java project settings:

- **Gradle**: Detects `build.gradle` or `build.gradle.kts` and configures:
  - `build/generated/sources/annotationProcessor/java/main`
  - Custom sourceSets from your build configuration
- **Maven**: Detects `pom.xml` and configures:
  - `target/generated-sources/annotations`
  - Custom source paths from build configuration

When configuration is updated, you'll receive a notification with an option to reload the window.

### Manual Commands

Use the command palette (`Ctrl+Shift+P` or `Cmd+Shift+P`) to access:

- **Dagger: Generate Stubs** - Manually trigger stub generation
- **Dagger: Reload Project** - Reload the project and regenerate all stubs
- **Create Dagger Component** - Generate a new Component template
- **Create Dagger Subcomponent** - Generate a new Subcomponent template
- **Create Dagger Module** - Generate a new Module template
- **Dagger: Open Dependency Graph** - Open interactive dependency graph in editor
- **Dagger: Refresh Dependency Graph** - Refresh the dependency graph
- **Dagger: Refresh Options** - Dropdown menu to refresh Tree or Graph
- **Dagger: Filter Options** - Dropdown menu for filter settings (Hilt Only, Problems Only)
- **Dagger: Search in Tree** - Search for components, modules, or types
- **Dagger: Filter by Scope** - Filter components by scope
- **Dagger: Clear Filters** - Clear all active filters

### Using Code Snippets

Type the following prefixes in a Java file to quickly generate Dagger boilerplate:

- **`dagger-module`** - Generate a complete Module with @Provides method
- **`dagger-component`** - Generate a complete Component interface
- **`dagger-subcomponent`** - Generate a Subcomponent with Builder
- **`dagger-provides`** - Generate a single @Provides method
- **`dagger-binds`** - Generate a single @Binds method

All snippets include bilingual (English/Chinese) comments explaining Dagger concepts.

### Using the Dagger Explorer

1. Open the **Dagger Explorer** in the sidebar (look for the Dagger icon)
2. Browse all Components in your project
3. Expand nodes to see Modules, Dependencies, and Provided Types
4. Click on any node to navigate to its definition
5. Use the toolbar buttons:
   - **Refresh Options** (dropdown): Refresh Tree or Graph
   - **Open Graph**: Open interactive dependency graph
   - **Search**: Search for specific components or types
   - **Filter by Scope**: Filter components by scope
   - **Filter Options** (dropdown): Toggle Hilt Only or Problems Only filters
   - **Clear Filters**: Remove all active filters

### Using the Interactive Dependency Graph

1. Open the graph from Dagger Explorer toolbar or command palette
2. The graph opens as a webview panel in the editor area
3. **Navigate**:
   - Pan: Click and drag
   - Zoom: Mouse wheel or pinch gesture
4. **Search**: Use the search box to find specific nodes
5. **Filter**: Toggle node type filters (Components, Modules, Bindings, Types)
6. **Jump to Code**: Click any node to navigate to its source code
7. **Refresh**: Click refresh button to update graph with latest changes

### Using Quick Fix

When you see an error in the Problems panel:

1. Click the lightbulb icon (💡) or press `Ctrl+.` (Windows/Linux) / `Cmd+.` (Mac)
2. Select from available Quick Fix options:
   - **Create @Provides method**: Adds a @Provides method to the current file
   - **Create @Binds method**: Adds a @Binds method to the current file
   - **Create new Module**: Creates a new Module file with the binding
   - **Remove duplicate**: Deletes duplicate binding methods
   - **Remove scope**: Removes incompatible scope annotations
   - **Add Subcomponent to Module**: Adds Subcomponent to Module's subcomponents parameter
3. The code is automatically inserted or modified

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

### Error Diagnosis & Quick Fix

**Missing Binding Detection**:
- Detects when a Component requires a type that cannot be provided
- Checks for @Inject constructors, @BindsInstance, and existing bindings
- Provides context-aware Quick Fix options

**Duplicate Binding Detection**:
- Identifies when the same type is bound multiple times (excluding Multibindings)
- Offers to remove duplicate bindings

**Scope Incompatibility Detection**:
- Warns when a binding's scope is incompatible with its Component's scope
- Offers to remove the incompatible scope annotation

**Circular Dependency Detection**:
- Detects circular dependencies between Components
- Shows the dependency cycle path

### Interactive Dependency Graph

Visualize your entire Dagger dependency structure:
- See all Components, Modules, Bindings, and their relationships
- Navigate by panning and zooming
- Search and filter to find specific items
- Click nodes to jump directly to source code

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

Visualize your dependency graph with rich information:

```
📦 Dagger Explorer
├── 📦 AppComponent (@Singleton) [5 types] [Hilt] ⚠️
│   ├── 📁 Modules (2)
│   │   ├── AppModule
│   │   │   ├── MyService provideMyService() (@Singleton)
│   │   │   └── ApiClient provideApiClient() (@Singleton)
│   │   └── NetworkModule
│   │       └── Retrofit provideRetrofit() (@Singleton)
│   ├── 🔗 Dependencies (1)
│   │   └── DatabaseComponent
│   └── 📋 Provided Types (5)
│       ├── MyService
│       ├── ApiClient
│       └── ...
└── 📦 ActivityComponent [3 types]
    └── ...
```

**Legend**:
- `[@Singleton]` - Component scope
- `[5 types]` - Number of provided types
- `[Hilt]` - Hilt component indicator
- `⚠️` - Component has problems (e.g., missing bindings)

### Interactive Dependency Graph

The dependency graph provides a visual representation of your Dagger dependency structure:

- **Nodes**: Color-coded by type (Components, Modules, Bindings, Types)
- **Edges**: Show relationships (uses, provides, depends on)
- **Layout**: Automatic force-directed layout for easy navigation
- **Interactivity**: Click nodes to jump to code, search and filter for specific items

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
4. Check if filters are active (try "Clear Filters" command)

### Issue: Quick Fix not appearing

**Solution**:
1. Ensure the error is from the Dagger extension (check source in Problems panel)
2. Make sure the file is saved
3. Try reloading the window
4. Check that the extension is enabled in settings

### Issue: Dependency graph is empty or not updating

**Solution**:
1. Click the refresh button in the graph panel
2. Run "Dagger: Generate Stubs" to ensure components are scanned
3. Check that Components have Modules or Dependencies defined
4. Try closing and reopening the graph panel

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

### With Quick Fix

When you see a missing binding error:

```java
@Component(modules = AppModule.class)
public interface AppComponent {
    UserService userService();  // ← Error: Missing binding
}
```

**Quick Fix options**:
1. **Create @Provides method** → Adds to AppModule:
   ```java
   @Provides
   UserService provideUserService() {
       // TODO: Implement provider logic
       return new UserService();
   }
   ```

2. **Create new Module** → Creates UserServiceModule with the binding

3. **Create @Binds method** → Adds abstract @Binds method (if using interface)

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
