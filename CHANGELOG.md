# Changelog

## [2.4.6] - 2026-01-24

### ✨ New Features

- **Build Tool Auto-Configuration**:
  - Automatic detection of Gradle (Groovy/Kotlin DSL) and Maven build tools
  - Auto-configure generated sources paths in VS Code Java project settings
  - Support for custom sourceSets and build configurations
  - Smart path resolution for annotation processor outputs
  - User-friendly notification when configuration is updated

- **CSpell Integration**:
  - Added spell checking support for Dagger-specific terminology
  - Custom dictionary for Dagger annotations and concepts
  - Prevents false positives in spell checking for Dagger code

- **Project Environment Detection**:
  - Enhanced project environment analysis
  - Better support for different build tool configurations
  - Improved generated sources path detection

### 🔧 Improvements

- **Java Parser Wrapper**:
  - Major enhancements to AST parsing capabilities
  - Better handling of complex Java syntax
  - Improved error recovery and fallback mechanisms
  - More robust annotation extraction

- **Binding Analyzer**:
  - Significant refactoring for better maintainability
  - Improved binding detection accuracy
  - Enhanced module resolution logic
  - Better handling of edge cases

- **Code Quality**:
  - Improved null safety checks
  - Better error handling throughout the codebase
  - Enhanced type guards and validation
  - Code cleanup and optimization

### 🐛 Bug Fixes

- Fixed null pointer exceptions in annotation parsing
- Improved handling of missing annotation names
- Enhanced error messages for better debugging
- Fixed edge cases in module resolution

---

## [2.4.5] - 2026-01-24

### ✨ New Features

- **Code Snippets**: 
  - Added comprehensive Dagger code snippets with bilingual (English/Chinese) comments
  - Snippets include: Module, Component, Subcomponent, @Provides method, @Binds method
  - Quick templates with educational inline comments explaining Dagger concepts
  - Auto-completion with `dagger-` prefix

- **Enhanced Dependency Graph (Mermaid Integration)**:
  - Migrated to Mermaid.js for better graph visualization
  - Support for multiple layout directions (Top-Down, Left-Right, etc.)
  - Export graph as Markdown or PNG image
  - Better performance and rendering quality
  - Improved dark theme integration

- **Advanced Filtering Options**:
  - Filter primitive types in dependency graph
  - Multiple layout options for better visualization
  - Enhanced search and filter capabilities

### 🔧 Improvements

- **Graph Visualization**:
  - Improved node styling with better color coding
  - Enhanced edge labels and relationships
  - Better handling of complex dependency chains
  - Smoother pan and zoom interactions

- **UI/UX Enhancements**:
  - Added toolbar controls for graph layout switching
  - Export functionality for documentation purposes
  - Improved empty state messages
  - Better responsive design for webview panels

### 🐛 Bug Fixes

- Fixed graph rendering issues with circular dependencies
- Improved component detection accuracy
- Fixed code snippets activation
- Enhanced error handling in graph generation

---

## [2.4.0] - 2026-01-24

### ✨ New Features

- **Advanced Error Diagnosis & Quick Fixes**:
  - Detect duplicate bindings, scope incompatibilities, circular dependencies, missing bindings
  - Provide Quick Fix actions: one-click creation of missing @Provides/@Binds methods or new Modules
  - Support Subcomponent Builder detection and quick fixes (auto-add Subcomponent to Module)
  - Support @BindsInstance detection to avoid false positives

- **Interactive Dependency Graph**:
  - Open zoomable dependency graph in editor area (Webview Panel)
  - Support search and filter nodes (Components, Modules, Bindings, Types)
  - Click nodes to jump directly to corresponding class definitions
  - Display complete dependency chains

- **Enhanced TreeView Features**:
  - Search and filter functionality (by module, type, scope)
  - Display node's provided type count and scope
  - Indicate Hilt components and problem nodes (e.g., missing bindings)
  - Show method names in Module bindings
  - Dropdown menus consolidate filter and refresh options

### 🔧 Improvements

- **Diagnostic Accuracy Enhancement**:
  - Ignore void return types (Members Injection methods)
  - Ignore Subcomponent Factory methods
  - Ignore Builder/Factory (Component's own parts)
  - Don't extract dependencies from Component method parameters (provided by caller)
  - Multibinding (IntoSet, IntoMap) allows multiple bindings
  - Scan stub directory to avoid false positives

- **UI/UX Improvements**:
  - Consolidate multiple buttons into dropdown menus to save space
  - Improve TreeView node display with more useful information

### 🐛 Bug Fixes

- Fixed TreeView issue where clicking Modules and Provided Types couldn't expand
- Fixed Module bindings not showing method names
- Fixed diagnostics false positives for stub directory

---

## [2.3.0] - 2026-01-22

### 🐛 Important Fixes

- **Fixed Component method parameter loss**: Now correctly captures and generates method parameters, supports Member Injection
- **Fixed settings.json parsing risk**: Use VS Code Configuration API instead of direct JSON parsing, supports JSONC format
- **Improved Regex parsing**: Support multi-line method declarations and annotations in parameters

### ✨ New Features

- **Support @Component.Factory**: Auto-detect and generate Factory methods
- **Support dependencies attribute**: Parse and generate setter methods for Component dependencies
- **Stub file cleanup mechanism**: Auto-cleanup old stub files that no longer correspond to any Component
- **Improved create() method logic**: Mark as @Deprecated based on whether Factory exists

### 🔧 Improvements

- Improved method parameter parsing, support annotations and complex types
- Improved Builder generation with dependencies support
- Auto-cleanup orphaned stub files to keep project clean

---

## [2.2.0] - 2026-01-22

### 🔧 Important Improvements

- **Stub classes implement Component interface**: Stub classes now implement corresponding Component interface, allowing IDE to correctly recognize associations
- **Auto-configure Java source path**: Automatically add stub directory to VS Code's Java source path configuration
- **Improved stub class structure**: Stub classes include all Component interface method implementations, providing better IDE support
- **Improved error handling**: Added more comprehensive error handling, tracking Components that failed to generate

### 🐛 Bug Fixes

- Fixed issue where stub classes couldn't establish associations with original Components
- Fixed issue where some Component stub classes were missing
- Improved stub generation process to ensure all Components have corresponding stubs

---

## [2.1.0] - 2026-01-22

### ✨ New Features

- **Project reload functionality**: Auto-force rescan and regenerate all stub classes when workspace reloads
- **Stub validation functionality**: Auto-check stub class existence during compilation, display warnings if missing
- **Component registry**: Establish association mapping between Components and stub classes, track all generated stubs
- **Auto-validation mechanism**: Auto-validate stub class existence on file save

### 🔧 Improvements

- Improved file change monitoring, auto-update Component mapping
- Added configuration change monitoring, auto-reload on configuration changes
- Optimized stub generation process, support force regeneration mode

---

## [2.0.0] - 2026-01-22

### ✨ New Features

- **Auto-complete DaggerXxxComponent**: When user types "Dagger", auto-provide completion suggestions for all Dagger Components
- **Go to Definition**: Press F12 on `DaggerXxxComponent` to jump to corresponding `@Component` interface
- **CodeLens support**: Display "Generated: DaggerXxxComponent" above `@Component` annotation, click to jump to generated stub class
- **Diagnostics support**: Convert Google Dagger compilation errors to more friendly VS Code diagnostic messages
- **Binding analyzer**: Support analyzing `@Provides`, `@Binds`, `@Inject constructor`, list bindings that Component can provide

### 🔧 Improvements

- Improved file monitoring mechanism, auto-refresh completion and definition providers
- Optimized Component scanning performance

---

## [1.1.0] - 2026-01-22

### 🔒 Security Improvements

- **Important**: Improved Component scanning logic, now checks `import` statements to confirm whether it's a Google Dagger Component
- Avoid conflicts with other frameworks' (e.g., Spring Boot) `@Component` annotations
- Support multiple import formats:
  - `import dagger.Component;`
  - `import dagger.*;`
  - `@dagger.Component` (fully qualified name)
- Explicitly exclude Spring Boot's `@Component` annotation

### 🐛 Bug Fixes

- Fixed issue where Spring Boot Components might be mistakenly identified as Google Dagger Components

### 📝 Documentation

- Updated README.md to explain security check mechanism

---

## [1.0.0] - 2026-01-22

### ✨ Initial Release

- Auto-scan Google Dagger Components
- Auto-generate stub classes
- File monitoring and auto-update
- VS Code extension support
- Standalone script support
