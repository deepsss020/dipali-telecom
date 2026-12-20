// Compatibility entry point: re-exports everything so existing server code and tests keep working unchanged.
// Browser code should import from "./domainHelpers" (no zod) and, only where a form needs it, from "./schemas".
export * from "./domainHelpers";
export * from "./schemas";
