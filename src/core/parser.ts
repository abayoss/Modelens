import type { IRSchema } from "./ir";

export interface ParserInput {
  projectPath: string;
  files?: string[];
}
export interface ParserResult {
  schema: IRSchema;
  warnings: string[];
}
export type ParserOutput = IRSchema | ParserResult;
export function normalizeParserOutput(output: ParserOutput): ParserResult {
  if (!("schema" in output)) return { schema: output, warnings: [] };
  return output.warnings ? output : { schema: output.schema, warnings: [] };
}
export interface MongooseParser {
  readonly name: "mongoose";
  detect(projectPath: string): Promise<boolean>;
  parse(input: ParserInput): Promise<ParserOutput>;
}
