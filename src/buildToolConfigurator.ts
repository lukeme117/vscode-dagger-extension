import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

export enum BuildTool {
    GradleGroovy = 'GRADLE_GROOVY',
    GradleKotlin = 'GRADLE_KOTLIN',
    Maven = 'MAVEN',
    None = 'NONE'
}

/**
 * Build Tool Configurator
 * 智慧偵測 Gradle/Maven 的生成源碼路徑並更新 .vscode/settings.json
 */
export class BuildToolConfigurator {
    private workspaceRoot: string;
    private buildTool: BuildTool = BuildTool.None;
    private buildFilePath: string = '';
    private detectedSourcePaths: string[] = [];

    constructor(workspaceRoot: string) {
        this.workspaceRoot = workspaceRoot;
        this.detectBuildTool();
    }

    /**
     * 偵測專案使用的 build tool
     */
    private detectBuildTool(): void {
        const gradleKtsPath = path.join(this.workspaceRoot, 'build.gradle.kts');
        const gradleGroovyPath = path.join(this.workspaceRoot, 'build.gradle');
        const mavenPath = path.join(this.workspaceRoot, 'pom.xml');

        if (fs.existsSync(gradleKtsPath)) {
            this.buildTool = BuildTool.GradleKotlin;
            this.buildFilePath = gradleKtsPath;
        } else if (fs.existsSync(gradleGroovyPath)) {
            this.buildTool = BuildTool.GradleGroovy;
            this.buildFilePath = gradleGroovyPath;
        } else if (fs.existsSync(mavenPath)) {
            this.buildTool = BuildTool.Maven;
            this.buildFilePath = mavenPath;
        }
    }

    /**
     * 取得偵測到的 build tool
     */
    getBuildTool(): BuildTool {
        return this.buildTool;
    }

    /**
     * 取得主要 generated sources 路徑
     */
    getGeneratedSourcesPath(): string {
        switch (this.buildTool) {
            case BuildTool.GradleGroovy:
            case BuildTool.GradleKotlin:
                return path.join(this.workspaceRoot, 'build', 'generated', 'sources', 'annotationProcessor', 'java', 'main');
            case BuildTool.Maven:
                return path.join(this.workspaceRoot, 'target', 'generated-sources', 'annotations');
            default:
                return '';
        }
    }

    /**
     * 取得所有偵測到的源碼路徑
     */
    getAllSourcePaths(): string[] {
        return [...this.detectedSourcePaths];
    }

    /**
     * 確保 .vscode/settings.json 包含所有必要的源碼路徑
     * @returns true if configuration was updated
     */
    async ensureGeneratedSourcesConfigured(): Promise<boolean> {
        if (this.buildTool === BuildTool.None) {
            console.log('[BuildToolConfigurator] No build tool detected');
            return false;
        }

        try {
            // 收集所有需要的源碼路徑
            this.collectSourcePaths();

            // 更新 .vscode/settings.json
            return await this.updateVSCodeSettings();
        } catch (error) {
            console.error('[BuildToolConfigurator] Error configuring:', error);
            return false;
        }
    }

    /**
     * 收集所有需要的源碼路徑
     */
    private collectSourcePaths(): void {
        this.detectedSourcePaths = [];

        switch (this.buildTool) {
            case BuildTool.GradleGroovy:
            case BuildTool.GradleKotlin:
                this.collectGradleSourcePaths();
                break;
            case BuildTool.Maven:
                this.collectMavenSourcePaths();
                break;
        }

        console.log('[BuildToolConfigurator] Detected source paths:', this.detectedSourcePaths);
    }

    /**
     * 收集 Gradle 專案的源碼路徑
     */
    private collectGradleSourcePaths(): void {
        const content = fs.readFileSync(this.buildFilePath, 'utf-8');

        // 預設路徑: build/generated/sources/annotationProcessor/java/main
        const defaultPath = 'build/generated/sources/annotationProcessor/java/main';
        this.detectedSourcePaths.push(defaultPath);

        // 解析自定義 sourceSets
        const customPaths = this.parseGradleSourceSets(content);
        for (const customPath of customPaths) {
            if (!this.detectedSourcePaths.includes(customPath)) {
                this.detectedSourcePaths.push(customPath);
            }
        }
    }

    /**
     * 解析 Gradle 的 sourceSets 配置
     */
    private parseGradleSourceSets(content: string): string[] {
        const paths: string[] = [];

        // 匹配 Kotlin DSL: srcDir("path") 或 srcDir("${buildDir}/path")
        const kotlinSrcDirRegex = /srcDir\s*\(\s*["']([^"']+)["']\s*\)/g;
        let match;
        while ((match = kotlinSrcDirRegex.exec(content)) !== null) {
            let srcPath = match[1];
            // 處理 ${buildDir} 或 $buildDir 變數
            srcPath = srcPath.replace(/\$\{?buildDir\}?/g, 'build');
            if (srcPath && !srcPath.startsWith('src/')) {
                paths.push(srcPath);
            }
        }

        // 匹配 Groovy DSL: srcDir "path" 或 srcDir "${buildDir}/path"
        const groovySrcDirRegex = /srcDir\s+["']([^"']+)["']/g;
        while ((match = groovySrcDirRegex.exec(content)) !== null) {
            let srcPath = match[1];
            srcPath = srcPath.replace(/\$\{?buildDir\}?/g, 'build');
            if (srcPath && !srcPath.startsWith('src/') && !paths.includes(srcPath)) {
                paths.push(srcPath);
            }
        }

        // 匹配 srcDirs 陣列
        const srcDirsRegex = /srcDirs?\s*[=(]\s*\[([^\]]+)\]/g;
        while ((match = srcDirsRegex.exec(content)) !== null) {
            const dirsContent = match[1];
            const dirMatches = dirsContent.match(/["']([^"']+)["']/g);
            if (dirMatches) {
                for (const dirMatch of dirMatches) {
                    let srcPath = dirMatch.replace(/["']/g, '');
                    srcPath = srcPath.replace(/\$\{?buildDir\}?/g, 'build');
                    if (srcPath && !srcPath.startsWith('src/') && !paths.includes(srcPath)) {
                        paths.push(srcPath);
                    }
                }
            }
        }

        return paths;
    }

    /**
     * 收集 Maven 專案的源碼路徑
     */
    private collectMavenSourcePaths(): void {
        const content = fs.readFileSync(this.buildFilePath, 'utf-8');

        // 預設路徑: target/generated-sources/annotations
        const defaultPath = 'target/generated-sources/annotations';
        this.detectedSourcePaths.push(defaultPath);

        // 解析自定義 add-source 配置
        const customPaths = this.parseMavenAddSources(content);
        for (const customPath of customPaths) {
            if (!this.detectedSourcePaths.includes(customPath)) {
                this.detectedSourcePaths.push(customPath);
            }
        }
    }

    /**
     * 解析 Maven 的 add-source 配置
     */
    private parseMavenAddSources(content: string): string[] {
        const paths: string[] = [];

        // 匹配 <source>path</source> 標籤
        const sourceRegex = /<source>([^<]+)<\/source>/g;
        let match;
        while ((match = sourceRegex.exec(content)) !== null) {
            let srcPath = match[1].trim();
            // 處理 ${project.build.directory} 或類似變數
            srcPath = srcPath.replace(/\$\{project\.build\.directory\}/g, 'target');
            srcPath = srcPath.replace(/\$\{basedir\}/g, '.');
            if (srcPath && !srcPath.startsWith('src/')) {
                paths.push(srcPath);
            }
        }

        // 匹配 build-helper-maven-plugin 的 sources 配置
        const sourcesBlockRegex = /<sources>([\s\S]*?)<\/sources>/g;
        while ((match = sourcesBlockRegex.exec(content)) !== null) {
            const sourcesContent = match[1];
            const innerSourceRegex = /<source>([^<]+)<\/source>/g;
            let innerMatch;
            while ((innerMatch = innerSourceRegex.exec(sourcesContent)) !== null) {
                let srcPath = innerMatch[1].trim();
                srcPath = srcPath.replace(/\$\{project\.build\.directory\}/g, 'target');
                srcPath = srcPath.replace(/\$\{basedir\}/g, '.');
                if (srcPath && !srcPath.startsWith('src/') && !paths.includes(srcPath)) {
                    paths.push(srcPath);
                }
            }
        }

        return paths;
    }

    /**
     * 更新 .vscode/settings.json
     */
    private async updateVSCodeSettings(): Promise<boolean> {
        if (this.detectedSourcePaths.length === 0) {
            return false;
        }

        try {
            const config = vscode.workspace.getConfiguration('java.project');
            const currentPaths = config.get<string[]>('sourcePaths') || [];

            // 找出需要新增的路徑
            const pathsToAdd = this.detectedSourcePaths.filter(p => !currentPaths.includes(p));

            if (pathsToAdd.length === 0) {
                console.log('[BuildToolConfigurator] All source paths already configured');
                return false;
            }

            // 更新設定
            const newPaths = [...currentPaths, ...pathsToAdd];
            await config.update('sourcePaths', newPaths, vscode.ConfigurationTarget.Workspace);

            console.log('[BuildToolConfigurator] Added source paths:', pathsToAdd);
            return true;
        } catch (error) {
            console.error('[BuildToolConfigurator] Failed to update settings:', error);
            return false;
        }
    }

    /**
     * 顯示配置成功訊息
     */
    showConfigurationMessage(wasConfigured: boolean): void {
        if (wasConfigured) {
            const pathsList = this.detectedSourcePaths.join(', ');
            vscode.window.showInformationMessage(
                `Dagger: 已將生成源碼路徑添加到 Java 專案設定: ${pathsList}`,
                '重新載入視窗'
            ).then(selection => {
                if (selection === '重新載入視窗') {
                    vscode.commands.executeCommand('workbench.action.reloadWindow');
                }
            });
        }
    }
}
