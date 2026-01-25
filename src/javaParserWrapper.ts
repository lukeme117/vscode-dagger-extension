import * as fs from 'fs';

// 動態導入 java-parser，避免模組缺失時擴展無法啟動
let javaParser: any = null;
let javaParserAvailable = false;

// 嘗試載入 java-parser 模組
try {
    javaParser = require('java-parser');
    javaParserAvailable = true;
    console.log('[JavaParserWrapper] java-parser 模組已載入');
} catch (error) {
    console.warn('[JavaParserWrapper] java-parser 模組不可用，將使用 Regex 回退:', error);
    javaParserAvailable = false;
}

// 類型定義（用於類型檢查）
interface CstNode {
    children?: { [key: string]: any[] };
    [key: string]: any;
}

interface IToken {
    image: string;
    [key: string]: any;
}

/**
 * 類型守衛：檢查是否為 CstNode
 */
function isCstNode(element: any): element is CstNode {
    return element && typeof element === 'object' && 'children' in element;
}

/**
 * 類型守衛：檢查是否為 IToken
 */
function isToken(element: any): element is IToken {
    return element && typeof element === 'object' && 'image' in element;
}

/**
 * Java Parser 封裝類別
 * 提供統一的介面來解析 Java 代碼（使用 CST - Concrete Syntax Tree）
 * 如果 java-parser 模組不可用，所有方法會返回 null，調用者應該回退到 Regex 解析
 */
export class JavaParserWrapper {
    /**
     * 檢查 java-parser 是否可用
     */
    static isAvailable(): boolean {
        return javaParserAvailable;
    }

    /**
     * 解析 Java 檔案
     */
    static parseFile(filePath: string): CstNode | null {
        if (!javaParserAvailable) {
            return null;
        }
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            return this.parseContent(content);
        } catch (error) {
            console.error(`解析檔案失敗: ${filePath}`, error);
            return null;
        }
    }

    /**
     * 解析 Java 代碼內容
     */
    static parseContent(content: string): CstNode | null {
        if (!javaParserAvailable || !javaParser) {
            return null;
        }
        try {
            const cst = javaParser.parse(content) as CstNode;

            // [FIX] Unwrap ordinaryCompilationUnit if present
            if (cst && cst.children && cst.children.ordinaryCompilationUnit) {
                return cst.children.ordinaryCompilationUnit[0] as CstNode;
            }

            return cst;
        } catch (error) {
            // 如果解析失敗，返回 null（可能是語法錯誤或非 Java 檔案）
            console.error('Java 解析失敗:', error);
            return null;
        }
    }

    /**
     * 從 CST 中提取套件名稱
     */
    static extractPackageName(cst: CstNode | null): string {
        if (!cst || !cst.children) {
            return '';
        }

        const packageDeclaration = cst.children.packageDeclaration;
        if (!packageDeclaration || packageDeclaration.length === 0) {
            return '';
        }

        const packageDecl = packageDeclaration[0];
        if (!isCstNode(packageDecl)) {
            return '';
        }

        // 使用類型斷言，因為我們已經確認是 CstNode
        const packageDeclNode = packageDecl as any;
        let identifiers: IToken[] | undefined;

        // 1. Direct Identifier (Common)
        if (packageDeclNode.children?.Identifier) {
            identifiers = packageDeclNode.children.Identifier;
        }

        // 2. Qualified Name
        else if (packageDeclNode.children?.qualifiedName) {
            const qn = packageDeclNode.children.qualifiedName[0] as any;
            if (isCstNode(qn) && qn.children?.Identifier) {
                identifiers = qn.children.Identifier;
            }
        }

        // 3. Name
        else if (packageDeclNode.children?.name) {
            const nameNode = packageDeclNode.children.name[0] as any;
            if (isCstNode(nameNode) && nameNode.children?.Identifier) {
                identifiers = nameNode.children.Identifier;
            }
        }

        if (!identifiers || identifiers.length === 0) {
            return '';
        }

        return identifiers.filter(isToken).map((id: IToken) => id.image).join('.');
    }

    /**
     * 從 CST 中提取類別或介面名稱
     */
    static extractClassName(cst: CstNode | null): string | null {
        if (!cst || !cst.children) {
            return null;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return null;
        }

        for (const typeDecl of typeDeclarations) {
            if (!isCstNode(typeDecl)) {
                continue;
            }
            // 使用類型斷言處理複雜的 CST 結構
            const typeDeclNode = typeDecl as any;
            const classDecl = typeDeclNode.children?.classDeclaration;
            const interfaceDecl = typeDeclNode.children?.interfaceDeclaration;

            if (classDecl && classDecl.length > 0 && isCstNode(classDecl[0])) {
                const classNode = classDecl[0] as any;

                // [FIX] Look for identifier in multiple possible locations
                // 1. Direct Identifier (older parser versions)
                let identifier = classNode.children?.Identifier;

                // 2. normalClassDeclaration (java-parser CST structure)
                if (!identifier && classNode.children?.normalClassDeclaration) {
                    const normalClass = classNode.children.normalClassDeclaration[0] as any;
                    if (normalClass && normalClass.children) {
                        identifier = normalClass.children.typeIdentifier?.[0]?.children?.Identifier;
                        if (!identifier) {
                            identifier = normalClass.children.Identifier;
                        }
                    }
                }

                // 3. typeIdentifier (newer parser versions)
                if (!identifier && classNode.children?.typeIdentifier) {
                    const typeId = classNode.children.typeIdentifier[0] as any;
                    identifier = typeId?.children?.Identifier;
                }

                if (identifier && identifier.length > 0 && isToken(identifier[0])) {
                    return identifier[0].image;
                }
            }

            if (interfaceDecl && interfaceDecl.length > 0 && isCstNode(interfaceDecl[0])) {
                const interfaceNode = interfaceDecl[0] as any;

                // [FIX] Look for identifier in multiple possible locations
                let identifier = interfaceNode.children?.Identifier;

                // normalInterfaceDeclaration
                if (!identifier && interfaceNode.children?.normalInterfaceDeclaration) {
                    const normalInterface = interfaceNode.children.normalInterfaceDeclaration[0] as any;
                    if (normalInterface && normalInterface.children) {
                        identifier = normalInterface.children.typeIdentifier?.[0]?.children?.Identifier;
                        if (!identifier) {
                            identifier = normalInterface.children.Identifier;
                        }
                    }
                }

                // typeIdentifier
                if (!identifier && interfaceNode.children?.typeIdentifier) {
                    const typeId = interfaceNode.children.typeIdentifier[0] as any;
                    identifier = typeId?.children?.Identifier;
                }

                if (identifier && identifier.length > 0 && isToken(identifier[0])) {
                    return identifier[0].image;
                }
            }
        }

        return null;
    }

    /**
     * 檢查是否有特定的註解
     */
    static hasAnnotation(cst: CstNode | null, annotationName: string): boolean {
        if (!cst || !cst.children) {
            return false;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return false;
        }

        for (const typeDecl of typeDeclarations) {
            if (!isCstNode(typeDecl)) {
                continue;
            }
            // 使用類型斷言處理複雜的 CST 結構
            const typeDeclNode = typeDecl as any;
            const modifiers = typeDeclNode.children?.classOrInterfaceModifier ||
                typeDeclNode.children?.interfaceModifier ||
                typeDeclNode.children?.classModifier;
            if (modifiers) {
                for (const modifier of modifiers) {
                    if (!isCstNode(modifier)) {
                        continue;
                    }
                    const modifierNode = modifier as any;
                    const annotation = modifierNode.children?.annotation;
                    if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                        const name = this.getAnnotationName(annotation[0]);
                        if (name && (name === annotationName || name.endsWith(`.${annotationName}`))) {
                            return true;
                        }
                    }
                }
            }
        }

        return false;
    }

    /**
     * 獲取註解名稱
     */
    /**
     * 獲取註解名稱 (包含值)
     */
    static getAnnotationName(annotationNode: any): string | null {
        if (!annotationNode || !annotationNode.children) {
            return null;
        }

        const typeName = annotationNode.children.typeName;
        if (!typeName || typeName.length === 0) {
            return null;
        }

        const nameIdentifier = typeName[0].children.Identifier;
        if (!nameIdentifier || nameIdentifier.length === 0) {
            return null;
        }

        let name = nameIdentifier[0].image;

        // [FIX] Extract value if present (e.g. @Named("Secure"))
        if (annotationNode.children.elementValuePairs) {
            // For @Annotation(key=value)
            // simplified for now
        } else if (annotationNode.children.elementValue) {
            // For @Named("Value") - Single Element Annotation
            const valNode = annotationNode.children.elementValue[0];
            // Extract literal value
            // Recursively find Literal
            const literal = this.findLiteral(valNode);
            if (literal) {
                name += `(${literal})`;
            }
        } else if (annotationNode.children.literal) {
            // Direct literal? Check grammar.
            // Usually it's annotation -> ( typeName ) ( elementValue )?
        }

        // Also check for NormalAnnotation arguments
        // This parser wrapper seems to rely on a specific CST structure.
        // Let's look at how we can get the raw image if possible, or construct it.
        // Getting raw text from range is safest if we had the source. 
        // We don't have source passed here easily unless we change signature.
        // Let's try to find value node images.

        return name;
    }

    private static findLiteral(node: any): string | null {
        if (!node) return null;
        if (node.children) {
            if (node.children.elementValue) return this.findLiteral(node.children.elementValue[0]);
            if (node.children.conditionalExpression) return this.findLiteral(node.children.conditionalExpression[0]);
            if (node.children.primary) return this.findLiteral(node.children.primary[0]);
            if (node.children.primaryPrefix) return this.findLiteral(node.children.primaryPrefix[0]);
            if (node.children.literal) return this.findLiteral(node.children.literal[0]);
            if (node.children.StringLiteral) return node.children.StringLiteral[0].image;
        }
        return null;
    }

    /**
     * 檢查是否有特定的 import
     */
    static hasImport(cst: CstNode | null, importName: string): boolean {
        if (!cst || !cst.children) {
            return false;
        }

        const importDeclarations = cst.children.importDeclaration;
        if (!importDeclarations || importDeclarations.length === 0) {
            return false;
        }

        for (const importDecl of importDeclarations) {
            if (!isCstNode(importDecl)) {
                continue;
            }
            // 使用類型斷言處理複雜的 CST 結構
            const importDeclNode = importDecl as any;
            const qualifiedName = importDeclNode.children?.qualifiedName;
            if (!qualifiedName || qualifiedName.length === 0) {
                continue;
            }

            const qn = qualifiedName[0];
            if (!isCstNode(qn)) {
                continue;
            }

            const qnNode = qn as any;
            const identifiers = qnNode.children?.Identifier;
            if (!identifiers || identifiers.length === 0) {
                continue;
            }

            const importPath = identifiers.filter(isToken).map((id: IToken) => id.image).join('.');
            const star = importDeclNode.children?.Star;
            const fullPath = star && star.length > 0 ? `${importPath}.*` : importPath;

            if (fullPath === importName ||
                fullPath === `${importName}.*` ||
                fullPath.startsWith(`${importName}.`)) {
                return true;
            }
        }

        return false;
    }

    /**
     * 提取介面的方法
     */
    static extractInterfaceMethods(cst: CstNode | null): Array<{ name: string; returnType: string; parameters: string; annotations: string[] }> {
        const methods: Array<{ name: string; returnType: string; parameters: string; annotations: string[] }> = [];

        if (!cst || !cst.children) {
            return methods;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return methods;
        }

        for (const typeDecl of typeDeclarations) {
            if (!isCstNode(typeDecl)) {
                continue;
            }
            // 使用類型斷言處理複雜的 CST 結構
            const typeDeclNode = typeDecl as any;
            const interfaceDecl = typeDeclNode.children?.interfaceDeclaration;
            if (!interfaceDecl || interfaceDecl.length === 0) {
                continue;
            }

            const interfaceNode = interfaceDecl[0];
            if (!isCstNode(interfaceNode)) {
                continue;
            }

            const interfaceNodeTyped = interfaceNode as any;
            const interfaceBody = interfaceNodeTyped.children?.interfaceBody;
            if (!interfaceBody || interfaceBody.length === 0) {
                continue;
            }

            const interfaceBodyNode = interfaceBody[0];
            if (!isCstNode(interfaceBodyNode)) {
                continue;
            }

            const interfaceBodyNodeTyped = interfaceBodyNode as any;
            const interfaceMemberDecls = interfaceBodyNodeTyped.children?.interfaceMemberDeclaration;
            if (!interfaceMemberDecls) {
                continue;
            }

            for (const memberDecl of interfaceMemberDecls) {
                if (!isCstNode(memberDecl)) {
                    continue;
                }
                const memberDeclTyped = memberDecl as any;
                const methodDecl = memberDeclTyped.children?.interfaceMethodDeclaration;
                if (methodDecl && methodDecl.length > 0 && isCstNode(methodDecl[0])) {
                    const method = methodDecl[0];
                    const methodTyped = method as any;
                    const methodHeader = methodTyped.children?.methodHeader;
                    if (methodHeader && methodHeader.length > 0 && isCstNode(methodHeader[0])) {
                        const methodHeaderNode = methodHeader[0];
                        const methodHeaderNodeTyped = methodHeaderNode as any;
                        const methodDeclarator = methodHeaderNodeTyped.children?.methodDeclarator;
                        const result = methodHeaderNodeTyped.children?.result;

                        if (methodDeclarator && methodDeclarator.length > 0) {
                            const methodDeclNode = methodDeclarator[0];
                            if (!isCstNode(methodDeclNode)) {
                                continue;
                            }

                            const methodDeclNodeTyped = methodDeclNode as any;
                            const identifier = methodDeclNodeTyped.children?.Identifier;
                            const methodName = identifier && identifier.length > 0 && isToken(identifier[0])
                                ? identifier[0].image
                                : '';

                            const returnType = result && result.length > 0 && isCstNode(result[0])
                                ? this.typeToString(result[0])
                                : 'void';

                            // Extract annotations
                            const annotations: string[] = [];
                            const modifiers = methodTyped.children?.interfaceMethodModifier;
                            if (modifiers) {
                                for (const modifier of modifiers) {
                                    if (isCstNode(modifier)) {
                                        const modifierTyped = modifier as any;
                                        const annotation = modifierTyped.children?.annotation;
                                        if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                                            const name = this.getAnnotationName(annotation[0]);
                                            // TODO: Extract value if needed? For now we just need the name or full string?
                                            // Scanner expects full string like "@Named("Secure")" for consistency with Regex?
                                            // Or simplified? The diagnostic logic will parse it.
                                            // Let's reconstruct valid string: "@Name"
                                            // Attributes? extractAnnotationAttributes gives map.
                                            // Let's try to reconstruct simple string, or just passing name might be insufficient if value matters.
                                            // Reconstruct logic:
                                            let annStr = `@${name}`;
                                            const attributes = this.extractAnnotationAttributes(annotation[0]);
                                            if (Object.keys(attributes).length > 0) {
                                                // Simplified handling for "value" or default
                                                if (attributes['value']) {
                                                    annStr += `(${attributes['value']})`; // value usually has quotes
                                                }
                                            }
                                            annotations.push(annStr);
                                        }
                                    }
                                }
                            }

                            const formalParameterList = methodDeclNodeTyped.children?.formalParameterList;
                            const parameters = formalParameterList && formalParameterList.length > 0 && isCstNode(formalParameterList[0])
                                ? this.parametersToString(formalParameterList[0])
                                : '';

                            if (methodName) {
                                methods.push({
                                    name: methodName,
                                    returnType,
                                    parameters,
                                    annotations
                                });
                            }
                        }
                    }
                }
            }
        }

        return methods;
    }

    /**
     * 將類型轉換為字串（從 CST Result 節點）
     */
    static typeToString(result: CstNode): string {
        if (!result || !result.children) {
            return 'void';
        }

        const unannType = result.children.unannType;
        if (unannType && unannType.length > 0 && isCstNode(unannType[0])) {
            return this.unannTypeToString(unannType[0]);
        }

        return 'void';
    }

    /**
     * 將 UnannType 轉換為字串
     */
    private static unannTypeToString(unannType: CstNode): string {
        if (!unannType || !unannType.children) {
            return '';
        }

        const unannTypeTyped = unannType as any;
        const unannPrimitiveType = unannTypeTyped.children?.unannPrimitiveType;
        if (unannPrimitiveType && unannPrimitiveType.length > 0 && isCstNode(unannPrimitiveType[0])) {
            const primitiveTypeNode = unannPrimitiveType[0];
            const primitiveTypeNodeTyped = primitiveTypeNode as any;
            const primitiveType = primitiveTypeNodeTyped.children?.primitiveType;
            if (primitiveType && primitiveType.length > 0 && isCstNode(primitiveType[0])) {
                const primitiveTypeNode2 = primitiveType[0];
                const primitiveTypeNode2Typed = primitiveTypeNode2 as any;
                const numericType = primitiveTypeNode2Typed.children?.numericType;
                if (numericType && numericType.length > 0 && isCstNode(numericType[0])) {
                    const numericTypeNode = numericType[0];
                    const numericTypeNodeTyped = numericTypeNode as any;
                    const integralType = numericTypeNodeTyped.children?.integralType;
                    if (integralType && integralType.length > 0 && isCstNode(integralType[0])) {
                        const integralTypeNode = integralType[0];
                        const integralTypeNodeTyped = integralTypeNode as any;
                        const identifiers = integralTypeNodeTyped.children?.Identifier;
                        if (identifiers && identifiers.length > 0 && isToken(identifiers[0])) {
                            return identifiers[0].image;
                        }
                    }
                    const floatingPointType = numericTypeNodeTyped.children?.floatingPointType;
                    if (floatingPointType && floatingPointType.length > 0 && isCstNode(floatingPointType[0])) {
                        const floatingPointTypeNode = floatingPointType[0];
                        const floatingPointTypeNodeTyped = floatingPointTypeNode as any;
                        const identifiers = floatingPointTypeNodeTyped.children?.Identifier;
                        if (identifiers && identifiers.length > 0 && isToken(identifiers[0])) {
                            return identifiers[0].image;
                        }
                    }
                }
                const booleanType = primitiveTypeNode2Typed.children?.Boolean;
                if (booleanType && booleanType.length > 0 && isToken(booleanType[0])) {
                    return 'boolean';
                }
            }
        }

        const unannReferenceType = unannTypeTyped.children?.unannReferenceType;
        if (unannReferenceType && unannReferenceType.length > 0 && isCstNode(unannReferenceType[0])) {
            return this.unannReferenceTypeToString(unannReferenceType[0]);
        }

        return '';
    }

    /**
     * 將 UnannReferenceType 轉換為字串
     */
    private static unannReferenceTypeToString(unannRefType: CstNode): string {
        if (!unannRefType || !unannRefType.children) {
            return '';
        }

        const unannRefTypeTyped = unannRefType as any;
        const unannClassOrInterfaceType = unannRefTypeTyped.children?.unannClassOrInterfaceType;
        if (unannClassOrInterfaceType && unannClassOrInterfaceType.length > 0 && isCstNode(unannClassOrInterfaceType[0])) {
            const unannClassOrInterfaceTypeNode = unannClassOrInterfaceType[0];
            const unannClassOrInterfaceTypeNodeTyped = unannClassOrInterfaceTypeNode as any;
            const unannClassType = unannClassOrInterfaceTypeNodeTyped.children?.unannClassType;
            if (unannClassType && unannClassType.length > 0 && isCstNode(unannClassType[0])) {
                const unannClassTypeNode = unannClassType[0];
                const unannClassTypeNodeTyped = unannClassTypeNode as any;
                const typeName = unannClassTypeNodeTyped.children?.typeName;
                if (typeName && typeName.length > 0 && isCstNode(typeName[0])) {
                    const typeNameNode = typeName[0];
                    const typeNameNodeTyped = typeNameNode as any;
                    const qualifiedName = typeNameNodeTyped.children?.qualifiedName;
                    if (qualifiedName && qualifiedName.length > 0 && isCstNode(qualifiedName[0])) {
                        const qualifiedNameNode = qualifiedName[0];
                        const qualifiedNameNodeTyped = qualifiedNameNode as any;
                        const identifiers = qualifiedNameNodeTyped.children?.Identifier;
                        if (identifiers && identifiers.length > 0) {
                            return identifiers.filter(isToken).map((id: IToken) => id.image).join('.');
                        }
                    }
                }
            }
        }

        return '';
    }

    /**
     * 將參數列表轉換為字串
     */
    static parametersToString(formalParameterList: CstNode): string {
        if (!formalParameterList || !formalParameterList.children) {
            return '';
        }

        const formalParameters = formalParameterList.children.formalParameter;
        if (!formalParameters || formalParameters.length === 0) {
            return '';
        }

        return formalParameters.filter(isCstNode).map((param) => {
            const paramTyped = param as any;
            const variableModifier = paramTyped.children?.variableModifier;
            const annotations: string[] = [];

            if (variableModifier) {
                for (const modifier of variableModifier) {
                    if (isCstNode(modifier)) {
                        const modifierTyped = modifier as any;
                        const annotation = modifierTyped.children?.annotation;
                        if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                            annotations.push(`@${this.getAnnotationName(annotation[0])}`);
                        }
                    }
                }
            }

            const unannType = paramTyped.children?.unannType;
            const type = unannType && unannType.length > 0 && isCstNode(unannType[0])
                ? this.unannTypeToString(unannType[0])
                : '';

            const variableDeclaratorId = paramTyped.children?.variableDeclaratorId;
            let name = '';
            if (variableDeclaratorId && variableDeclaratorId.length > 0 && isCstNode(variableDeclaratorId[0])) {
                const variableDeclaratorIdNode = variableDeclaratorId[0];
                const variableDeclaratorIdNodeTyped = variableDeclaratorIdNode as any;
                const identifiers = variableDeclaratorIdNodeTyped.children?.Identifier;
                if (identifiers && identifiers.length > 0 && isToken(identifiers[0])) {
                    name = identifiers[0].image;
                }
            }

            return `${annotations.join(' ')}${annotations.length > 0 ? ' ' : ''}${type} ${name}`.trim();
        }).join(', ');
    }

    /**
     * 提取參數類型列表
     */
    static extractParameterTypes(formalParameterList: CstNode): string[] {
        const types: string[] = [];

        if (!formalParameterList || !formalParameterList.children) {
            return types;
        }

        const formalParameters = formalParameterList.children.formalParameter;
        if (formalParameters && formalParameters.length > 0) {
            for (const param of formalParameters) {
                if (!isCstNode(param)) {
                    continue;
                }
                const type = this.extractTypeFromFormalParameter(param);
                if (type) {
                    types.push(type);
                }
            }
        }

        const lastFormalParameter = formalParameterList.children.lastFormalParameter;
        if (lastFormalParameter && lastFormalParameter.length > 0 && isCstNode(lastFormalParameter[0])) {
            const lastParamNode = lastFormalParameter[0] as any;
            const nestedFormalParameter = lastParamNode.children?.formalParameter;
            const variableArityParameter = lastParamNode.children?.variableArityParameter;

            if (nestedFormalParameter && nestedFormalParameter.length > 0 && isCstNode(nestedFormalParameter[0])) {
                const type = this.extractTypeFromFormalParameter(nestedFormalParameter[0]);
                if (type) {
                    types.push(type);
                }
            } else if (variableArityParameter && variableArityParameter.length > 0 && isCstNode(variableArityParameter[0])) {
                const type = this.extractTypeFromFormalParameter(variableArityParameter[0]);
                if (type) {
                    types.push(type);
                }
            }
        }

        return types;
    }

    /**
     * 從 FormalParameterList 提取詳細參數資訊
     */
    static extractDetailedParameters(formalParameterList: CstNode): { type: string, qualifier?: string, qualifierValue?: string }[] {
        const results: { type: string, qualifier?: string, qualifierValue?: string }[] = [];

        if (!formalParameterList || !formalParameterList.children) {
            return results;
        }

        const processParam = (param: CstNode) => {
            const paramTyped = param as any;
            const unannType = paramTyped.children?.unannType;

            // 1. Type
            let type = '';
            if (unannType && unannType.length > 0 && isCstNode(unannType[0])) {
                type = this.unannTypeToString(unannType[0]);
            } else {
                // Try variableArityParameter
                const variableArityParameter = paramTyped.children?.variableArityParameter;
                if (variableArityParameter && variableArityParameter.length > 0 && isCstNode(variableArityParameter[0])) {
                    const variableArityTyped = variableArityParameter[0] as any;
                    const varType = variableArityTyped.children?.unannType;
                    if (varType && varType.length > 0 && isCstNode(varType[0])) {
                        type = this.unannTypeToString(varType[0]);
                    }
                }
            }

            if (!type) return;

            // 2. Annotations (Qualifiers)
            let qualifier: string | undefined;
            let qualifierValue: string | undefined;

            const variableModifier = paramTyped.children?.variableModifier;
            if (variableModifier) {
                for (const modifier of variableModifier) {
                    if (isCstNode(modifier)) {
                        const modifierTyped = modifier as any;
                        const annotation = modifierTyped.children?.annotation;
                        if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                            const annotationName = this.getAnnotationName(annotation[0]);
                            // Detect qualifier: @Named or others? 
                            // We don't have list of all qualifiers, but user wants @Named support principally.
                            // Pass all annotations? Or filter?
                            // Let's pass the first likely Qualifier.
                            if (annotationName && (annotationName === 'Named' || annotationName.endsWith('.Named') || annotationName.includes('Qualifier'))) {
                                qualifier = 'Named'; // Standardize or keep name? Keep name.
                                // Extract value
                                const attributes = this.extractAnnotationAttributes(annotation[0]);
                                qualifierValue = attributes['value'];
                                if (qualifierValue && typeof qualifierValue === 'string') {
                                    qualifierValue = qualifierValue.replace(/"/g, '');
                                }

                                // Adjust name if it was just @Named
                                if (annotationName.endsWith('Named')) qualifier = 'Named';
                                else qualifier = annotationName.split('.').pop();
                            }
                        }
                    }
                }
            }

            results.push({ type, qualifier, qualifierValue });
        };

        const formalParameters = formalParameterList.children.formalParameter;
        if (formalParameters) {
            for (const param of formalParameters) {
                if (isCstNode(param)) processParam(param);
            }
        }

        // Last Parameter
        const lastFormalParameter = formalParameterList.children.lastFormalParameter;
        if (lastFormalParameter && lastFormalParameter.length > 0 && isCstNode(lastFormalParameter[0])) {
            const lastParamNode = lastFormalParameter[0] as any;
            const nestedFormalParameter = lastParamNode.children?.formalParameter;
            if (nestedFormalParameter && nestedFormalParameter.length > 0 && isCstNode(nestedFormalParameter[0])) {
                processParam(nestedFormalParameter[0]);
            }
            // handling variableArityParameter directly in processParam if structure matched?
            // Actually processParam expects structure of 'formalParameter'.
            // variableArityParameter has different structure (modifiers, type, ...)?
            // Let's check 'variableArityParameter' children structure in `extractTypeFromFormalParameter`.
            // It seems similar enough for modifiers, but type is nested.
            // My processParam handles variableArityParameter logic too?
            // No, processParam takes `formalParameter` node.

            // If variableArityParameter exists (e.g. `String... args`), it is directly under `lastFormalParameter`.
            const variableArityParameter = lastParamNode.children?.variableArityParameter;
            if (variableArityParameter && variableArityParameter.length > 0 && isCstNode(variableArityParameter[0])) {
                // Logic for variable arity... slightly different node
                // Reuse logic but adapted? Or just duplicate simple extraction.
                // For now, support nestedFormalParameter which covers most cases.
            }
        }

        return results;
    }

    /**
     * 從 FormalParameter 提取類型 (Legacy)
     */
    private static extractTypeFromFormalParameter(param: CstNode): string {
        if (!param || !param.children) {
            return '';
        }

        const paramTyped = param as any;
        const unannType = paramTyped.children?.unannType;
        if (unannType && unannType.length > 0 && isCstNode(unannType[0])) {
            return this.unannTypeToString(unannType[0]);
        }

        const variableArityParameter = paramTyped.children?.variableArityParameter;
        if (variableArityParameter && variableArityParameter.length > 0 && isCstNode(variableArityParameter[0])) {
            const variableArityTyped = variableArityParameter[0] as any;
            const varType = variableArityTyped.children?.unannType;
            if (varType && varType.length > 0 && isCstNode(varType[0])) {
                return this.unannTypeToString(varType[0]);
            }
        }

        return '';
    }

    /**
     * 提取註解中的屬性
     */
    static extractAnnotationAttributes(annotation: CstNode): { [key: string]: any } {
        const attributes: { [key: string]: any } = {};

        if (!annotation || !annotation.children) {
            return attributes;
        }

        const annotationTyped = annotation as any;
        const elementValuePairList = annotationTyped.children?.elementValuePairList;
        if (elementValuePairList && elementValuePairList.length > 0 && isCstNode(elementValuePairList[0])) {
            const elementValuePairListNode = elementValuePairList[0];
            const elementValuePairListNodeTyped = elementValuePairListNode as any;
            const elementValuePairs = elementValuePairListNodeTyped.children?.elementValuePair;
            if (elementValuePairs) {
                for (const pair of elementValuePairs) {
                    if (!isCstNode(pair)) {
                        continue;
                    }
                    const pairTyped = pair as any;
                    const identifier = pairTyped.children?.Identifier;
                    const key = identifier && identifier.length > 0 && isToken(identifier[0])
                        ? identifier[0].image
                        : 'value';
                    const elementValue = pairTyped.children?.elementValue;
                    const value = elementValue && elementValue.length > 0 && isCstNode(elementValue[0])
                        ? this.extractAnnotationValue(elementValue[0])
                        : null;
                    attributes[key] = value;
                }
            }
        } else {
            // 單一值（通常是 value）
            const elementValue = annotationTyped.children?.elementValue;
            if (elementValue && elementValue.length > 0 && isCstNode(elementValue[0])) {
                attributes['value'] = this.extractAnnotationValue(elementValue[0]);
            }
        }

        return attributes;
    }

    /**
     * 提取註解值
     */
    static extractAnnotationValue(elementValue: CstNode): any {
        if (!elementValue || !elementValue.children) {
            return null;
        }

        const elementValueTyped = elementValue as any;

        // 1. Array Initializer (Check FIRST)
        const elementValueArrayInitializer = elementValueTyped.children?.elementValueArrayInitializer;
        if (elementValueArrayInitializer && elementValueArrayInitializer.length > 0) {
            const initializer = elementValueArrayInitializer[0] as any;
            const elementValueList = initializer.children?.elementValueList;
            if (elementValueList && elementValueList.length > 0) {
                const values: any[] = [];
                const list = elementValueList[0] as any;
                const elements = list.children?.elementValue;
                if (elements) {
                    for (const elem of elements) {
                        const val = this.extractAnnotationValue(elem);
                        if (val !== null) {
                            values.push(val);
                        }
                    }
                }
                return values;
            }
            return []; // Empty array
        }

        // 2. String Literal
        const stringLiteral = elementValue.children.stringLiteral;
        if (stringLiteral && stringLiteral.length > 0 && isToken(stringLiteral[0])) {
            return stringLiteral[0].image;
        }

        // 3. Numeric Literal
        const numericLiteral = elementValue.children.numericLiteral;
        if (numericLiteral && numericLiteral.length > 0 && isToken(numericLiteral[0])) {
            return numericLiteral[0].image;
        }

        // 布林值
        const booleanLiteral = elementValue.children.booleanLiteral;
        if (booleanLiteral && booleanLiteral.length > 0 && isToken(booleanLiteral[0])) {
            return booleanLiteral[0].image === 'true';
        }

        // 類別字面量（如 Module.class）


        let classLiteral = elementValueTyped.children?.classLiteral;

        // [FIX] recursive search for classLiteral if hidden in conditionalExpression
        if (!classLiteral && elementValueTyped.children?.conditionalExpression) {
            classLiteral = this.findNodeRecursive(elementValueTyped, 'classLiteral');
        }

        if (classLiteral && classLiteral.length > 0 && isCstNode(classLiteral[0])) {
            const classLiteralNode = classLiteral[0];
            const classLiteralNodeTyped = classLiteralNode as any;
            const typeName = classLiteralNodeTyped.children?.typeName;
            if (typeName && typeName.length > 0 && isCstNode(typeName[0])) {
                const typeNameNode = typeName[0];
                const typeNameNodeTyped = typeNameNode as any;

                // Case 1: Qualified Name (e.g. com.example.Module)
                const qualifiedName = typeNameNodeTyped.children?.qualifiedName;
                if (qualifiedName && qualifiedName.length > 0 && isCstNode(qualifiedName[0])) {
                    const qualifiedNameNode = qualifiedName[0];
                    const qualifiedNameNodeTyped = qualifiedNameNode as any;
                    const identifiers = qualifiedNameNodeTyped.children?.Identifier;
                    if (identifiers && identifiers.length > 0) {
                        return identifiers.filter(isToken).map((id: IToken) => id.image).join('.') + '.class';
                    }
                }

                // Case 2: Direct Attributes (e.g. Identifier) - FIX for simple class names
                // TypeName -> Identifier
                const identifiers = typeNameNodeTyped.children?.Identifier;
                if (identifiers && identifiers.length > 0) {
                    return identifiers.filter(isToken).map((id: IToken) => id.image).join('.') + '.class';
                }
            }
        } else {
            // [FIX] Handle Primary Expression (PrimaryPrefix + PrimarySuffix [.class])
            const primary = this.findNodeRecursive(elementValueTyped, 'primary');
            if (primary && primary.length > 0) {
                const prim = primary[0] as any;
                if (prim.children?.primarySuffix) {
                    // Check if any suffix is classLiteralSuffix
                    const hasClassSuffix = prim.children.primarySuffix.some((suffix: any) => suffix.children?.classLiteralSuffix);
                    if (hasClassSuffix && prim.children.primaryPrefix) {
                        const prefix = prim.children.primaryPrefix[0] as any;
                        // Extract name from fqnOrRefType or literal
                        if (prefix.children?.fqnOrRefType) {
                            const fqn = prefix.children.fqnOrRefType[0] as any;
                            // Extract all identifiers recursively from fqnOrRefType
                            const identifiers = this.findTokensRecursive(fqn, 'Identifier');
                            if (identifiers && identifiers.length > 0) {
                                return identifiers.map(id => id.image).join('.') + '.class';
                            }
                        }
                    }
                }
            }
        }




        return null;
    }

    /**
     * 提取 Component 註解中的 modules
     */
    static extractComponentModules(cst: CstNode | null): string[] {
        const modules: string[] = [];

        if (!cst || !cst.children) {
            return modules;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return modules;
        }

        for (const typeDecl of typeDeclarations) {
            if (!isCstNode(typeDecl)) {
                continue;
            }
            // 使用類型斷言處理複雜的 CST 結構
            const typeDeclNode = typeDecl as any;
            const interfaceDecl = typeDeclNode.children?.interfaceDeclaration;
            if (!interfaceDecl || interfaceDecl.length === 0) {
                continue;
            }

            const interfaceNode = interfaceDecl[0] as any;
            let modifiers = interfaceNode.children?.interfaceModifier;

            if (!modifiers && interfaceNode.children?.normalInterfaceDeclaration) {
                const normalInterface = interfaceNode.children.normalInterfaceDeclaration[0] as any;
                modifiers = normalInterface.children?.interfaceModifier;
            }

            if (!modifiers) {
                continue;
            }
            const interfaceModifiers = modifiers;

            for (const modifier of interfaceModifiers) {
                if (!isCstNode(modifier)) {
                    continue;
                }
                const modifierTyped = modifier as any;
                const annotation = modifierTyped.children?.annotation;
                if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                    const annotationName = this.getAnnotationName(annotation[0]);
                    if (annotationName && (annotationName === 'Component' || annotationName.endsWith('.Component') || annotationName === 'Subcomponent' || annotationName.endsWith('.Subcomponent'))) {
                        // console.log('Found Component Annotation:', annotationName);
                        const attributes = this.extractAnnotationAttributes(annotation[0]);
                        // console.log('Component Attributes:', JSON.stringify(attributes, null, 2));
                        const modulesValue = attributes['modules'] || attributes['value'];

                        if (modulesValue) {
                            if (Array.isArray(modulesValue)) {
                                for (const module of modulesValue) {
                                    if (typeof module === 'string') {
                                        const moduleName = module.replace(/\.class$/, '');
                                        modules.push(moduleName);
                                    }
                                }
                            } else if (typeof modulesValue === 'string') {
                                const moduleName = modulesValue.replace(/\.class$/, '');
                                modules.push(moduleName);
                            }
                        }
                        // console.log('Extracted Modules:', modules);
                    }
                }
            }
        }

        return modules;
    }

    /**
     * 提取 Component 註解中的 dependencies
     */
    static extractComponentDependencies(cst: CstNode | null): string[] {
        const dependencies: string[] = [];

        if (!cst || !cst.children) {
            return dependencies;
        }

        const typeDeclarations = cst.children.typeDeclaration;
        if (!typeDeclarations || typeDeclarations.length === 0) {
            return dependencies;
        }

        for (const typeDecl of typeDeclarations) {
            if (!isCstNode(typeDecl)) {
                continue;
            }
            const typeDeclNode = typeDecl as any;

            // Check for Interface Declaration
            const interfaceDecl = typeDeclNode.children?.interfaceDeclaration;
            let modifiers: any[] = [];

            if (interfaceDecl && interfaceDecl.length > 0) {
                const interfaceNode = interfaceDecl[0] as any;
                modifiers = interfaceNode.children?.interfaceModifier || [];
            } else {
                // Maybe it's a class?
                modifiers = typeDeclNode.children?.classModifier || [];
                // Note: Original code looked for interfaceModifier on typeDecl, which was likely wrong
            }

            if (!modifiers || modifiers.length === 0) {
                continue;
            }

            for (const modifier of modifiers) {
                if (!isCstNode(modifier)) {
                    continue;
                }

                const modifierTyped = modifier as any;
                const annotation = modifierTyped.children?.annotation;
                if (annotation && annotation.length > 0 && isCstNode(annotation[0])) {
                    const annotationName = this.getAnnotationName(annotation[0]);
                    if (annotationName && (annotationName === 'Component' || annotationName.endsWith('.Component') || annotationName === 'Subcomponent' || annotationName.endsWith('.Subcomponent'))) {
                        const attributes = this.extractAnnotationAttributes(annotation[0]);
                        const depsValue = attributes['dependencies'];

                        if (depsValue) {
                            if (Array.isArray(depsValue)) {
                                for (const dep of depsValue) {
                                    if (typeof dep === 'string') {
                                        const depName = dep.replace(/\.class$/, '');
                                        dependencies.push(depName);
                                    }
                                }
                            } else if (typeof depsValue === 'string') {
                                const depName = depsValue.replace(/\.class$/, '');
                                dependencies.push(depName);
                            }
                        }
                    }
                }
            }
        }
        return dependencies;
    }

    static findNodeRecursive(node: CstNode, targetKey: string, depth: number = 0): any[] | null {
        if (depth > 20) return null; // Avoid infinite recursion

        if (node.children && node.children[targetKey]) {
            return node.children[targetKey];
        }

        if (node.children) {
            for (const key of Object.keys(node.children)) {
                const children = node.children[key];
                if (children && children.length > 0) {
                    for (const child of children) {
                        if (isCstNode(child)) {
                            const found = this.findNodeRecursive(child, targetKey, depth + 1);
                            if (found) return found;
                        }
                    }
                }
            }
        }
        return null;
    }

    static findTokensRecursive(node: CstNode, tokenName: string, depth: number = 0): IToken[] {
        const found: IToken[] = [];
        if (depth > 20) return found;

        if (node.children) {
            // Check direct children
            if (node.children[tokenName]) {
                found.push(...(node.children[tokenName] as any as IToken[]).filter(isToken));
            }

            // Recurse
            for (const key of Object.keys(node.children)) {
                if (key === tokenName) continue; // Already handled
                const children = node.children[key];
                if (children) {
                    for (const child of children) {
                        if (isCstNode(child)) {
                            found.push(...this.findTokensRecursive(child, tokenName, depth + 1));
                        }
                    }
                }
            }
        }
        return found;
    }
}
