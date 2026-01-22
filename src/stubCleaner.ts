import * as fs from 'fs';
import * as path from 'path';
import { ComponentInfo } from './scanner';

/**
 * 存根清理器
 * 清理不再對應任何 Component 的舊存根檔案
 */
export class StubCleaner {
    constructor(private stubDirectory: string) {}

    /**
     * 清理不再需要的存根檔案
     */
    async cleanOrphanedStubs(components: ComponentInfo[]): Promise<number> {
        if (!fs.existsSync(this.stubDirectory)) {
            return 0;
        }

        // 建立現有 Component 的存根檔案路徑集合
        const validStubPaths = new Set<string>();
        for (const component of components) {
            const stubClassName = `Dagger${component.name}`;
            const stubPath = path.join(
                this.stubDirectory,
                ...component.packageName.split('.'),
                `${stubClassName}.java`
            );
            validStubPaths.add(stubPath);
        }

        // 遞迴掃描存根目錄，找出孤兒檔案
        const orphanedFiles: string[] = [];
        this.scanStubDirectory(this.stubDirectory, validStubPaths, orphanedFiles);

        // 刪除孤兒檔案
        let deletedCount = 0;
        for (const filePath of orphanedFiles) {
            try {
                fs.unlinkSync(filePath);
                deletedCount++;
                console.log(`已刪除孤兒存根檔案: ${filePath}`);
            } catch (error) {
                console.error(`刪除檔案失敗: ${filePath}`, error);
            }
        }

        // 清理空目錄
        this.cleanEmptyDirectories(this.stubDirectory);

        return deletedCount;
    }

    /**
     * 遞迴掃描存根目錄
     */
    private scanStubDirectory(
        dir: string,
        validPaths: Set<string>,
        orphanedFiles: string[]
    ): void {
        if (!fs.existsSync(dir)) {
            return;
        }

        const entries = fs.readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);

            if (entry.isDirectory()) {
                // 遞迴掃描子目錄
                this.scanStubDirectory(fullPath, validPaths, orphanedFiles);
            } else if (entry.isFile() && entry.name.endsWith('.java')) {
                // 檢查是否為孤兒檔案
                if (!validPaths.has(fullPath)) {
                    orphanedFiles.push(fullPath);
                }
            }
        }
    }

    /**
     * 清理空目錄
     */
    private cleanEmptyDirectories(dir: string): void {
        if (!fs.existsSync(dir)) {
            return;
        }

        const entries = fs.readdirSync(dir, { withFileTypes: true });

        // 先清理子目錄
        for (const entry of entries) {
            if (entry.isDirectory()) {
                const subDir = path.join(dir, entry.name);
                this.cleanEmptyDirectories(subDir);

                // 檢查子目錄是否為空
                try {
                    const subEntries = fs.readdirSync(subDir);
                    if (subEntries.length === 0) {
                        fs.rmdirSync(subDir);
                        console.log(`已刪除空目錄: ${subDir}`);
                    }
                } catch (error) {
                    // 忽略錯誤
                }
            }
        }
    }
}
