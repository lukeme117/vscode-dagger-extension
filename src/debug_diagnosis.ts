
import * as fs from 'fs';
import * as path from 'path';
import { JavaParserWrapper } from './javaParserWrapper';
import { ModuleResolver } from './moduleResolver';

function log(message: string) {
    fs.appendFileSync('diagnosis_log.txt', message + '\n');
}

function isToken(element: any) {
    return element && typeof element === 'object' && 'image' in element;
}

async function runDiagnosis() {
    fs.writeFileSync('diagnosis_log.txt', '');
    const originalLog = console.log;
    console.log = function (...args) {
        fs.appendFileSync('diagnosis_log.txt', args.map(a => String(a)).join(' ') + '\n');
        // originalLog.apply(console, args); // Optional: keep stdout
    };
    log('--- Starting Diagnosis ---');

    const projectRoot = 'f:/Projects/cursorProjects/daggerTest';
    const filePath = 'f:/Projects/cursorProjects/daggerTest/src/main/java/com/example/standard/feature/user/UserComponent.java';

    log(`Target File: ${filePath}`);
    if (!fs.existsSync(filePath)) { log('File not found'); return; }

    const content = fs.readFileSync(filePath, 'utf-8');
    log('\n--- Parsing Content ---');
    const cst = JavaParserWrapper.parseContent(content);

    if (!cst) {
        log('CST is null');
        return;
    }
    log('CST Parsed successfully');

    // 1. Diagnose Package Name
    const packageName = JavaParserWrapper.extractPackageName(cst);
    log(`Package Name: '${packageName}'`);

    if (cst.children?.packageDeclaration) {
        const pd = cst.children.packageDeclaration[0] as any;
        const ids = pd.children?.Identifier;
        if (ids) {
            log(`Package Decl has ${ids.length} Identifiers`);
            ids.forEach((id: any, i: number) => {
                log(`ID[${i}]: image='${id.image}', isToken=${isToken(id)}`);
                log(`KEYS: ${Object.keys(id)}`);
            });
        } else {
            log('Package Decl has NO Identifiers');
        }
    }

    // 2. Diagnose Modules
    const modules = JavaParserWrapper.extractComponentModules(cst);
    log(`Extracted Modules: ${JSON.stringify(modules)}`);

    if (cst.children?.typeDeclaration) {
        const td = cst.children.typeDeclaration[0] as any;
        const intf = td.children?.interfaceDeclaration?.[0] as any;
        if (intf && intf.children?.interfaceModifier) {
            const modifiers = intf.children.interfaceModifier;
            modifiers.forEach((m: any, idx: number) => {
                const ann = m.children?.annotation?.[0];
                if (ann) {
                    const attrs = JavaParserWrapper.extractAnnotationAttributes(ann);
                    log(`Modifier[${idx}] Annotation Attributes: ${JSON.stringify(attrs)}`);
                }
            });
        }
    }

    // 3. Test Resolution
    log('\n--- Testing Module Resolution ---');
    const resolver = new ModuleResolver(projectRoot);
    const modulesToResolve = ['UserModule']; // Update for UserComponent
    const pkg = packageName || 'com.example.standard.feature.user';

    for (const mod of modulesToResolve) {
        log(`Resolving ${mod}...`);
        const resolvedPath = await resolver.resolve(mod, {
            componentFilePath: filePath,
            componentPackage: pkg
        });
        log(`  -> ${resolvedPath ? 'FOUND: ' + resolvedPath : 'NOT FOUND'}`);
    }
}

runDiagnosis();
