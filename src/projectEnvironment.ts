import * as fs from 'fs';
import * as path from 'path';

export enum BuildTool {
    Gradle = 'GRADLE',
    Maven = 'MAVEN',
    None = 'NONE'
}

export class ProjectEnvironment {
    private generatedSourcePaths: string[] = [];
    private buildTool: BuildTool = BuildTool.None;

    constructor(private workspaceRoot: string) {
        this.detectBuildTool();
        this.configureGeneratedPaths();
    }

    private detectBuildTool() {
        if (fs.existsSync(path.join(this.workspaceRoot, 'build.gradle')) ||
            fs.existsSync(path.join(this.workspaceRoot, 'build.gradle.kts'))) {
            this.buildTool = BuildTool.Gradle;
        } else if (fs.existsSync(path.join(this.workspaceRoot, 'pom.xml'))) {
            this.buildTool = BuildTool.Maven;
        } else {
            this.buildTool = BuildTool.None;
        }
    }

    private configureGeneratedPaths() {
        this.generatedSourcePaths = [];

        // Common defaults
        this.generatedSourcePaths.push(path.join(this.workspaceRoot, 'bin', 'generated-sources', 'annotations'));

        if (this.buildTool === BuildTool.Gradle) {
            // Gradle defaults
            // Modern Gradle (Annotation Processor)
            this.generatedSourcePaths.push(
                path.join(this.workspaceRoot, 'build', 'generated', 'sources', 'annotationProcessor', 'java', 'main')
            );
            // KAPT (Kotlin)
            this.generatedSourcePaths.push(
                path.join(this.workspaceRoot, 'build', 'generated', 'source', 'kapt', 'main')
            );
            // KSP
            this.generatedSourcePaths.push(
                path.join(this.workspaceRoot, 'build', 'generated', 'ksp', 'main', 'java')
            );
        } else if (this.buildTool === BuildTool.Maven) {
            // Maven defaults
            this.generatedSourcePaths.push(
                path.join(this.workspaceRoot, 'target', 'generated-sources', 'annotations')
            );
        }
    }

    public getGeneratedSourcePaths(): string[] {
        return this.generatedSourcePaths;
    }

    public getBuildTool(): BuildTool {
        return this.buildTool;
    }
}
