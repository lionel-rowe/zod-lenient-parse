// deno-lint-ignore-file no-explicit-any
import type * as z from 'zod'

/**
 * Parses data against a Zod schema leniently, recursively using default values for missing or invalid fields.
 *
 * @param schema The Zod schema to validate against
 * @param data The data to be parsed
 * @param defaultValue The default value to use if parsing fails (or adopt recursively if parsing partially succeeds)
 * @returns The parsed data
 */
export function lenientParse<T>(schema: z.ZodType<T>, data: unknown, defaultValue: NoInfer<T>): T {
	let x = schema.safeParse(data)
	if (x.success) return x.data
	x = schema.safeParse(_lenientParse(schema, data, defaultValue))
	if (x.success) return x.data
	return defaultValue
}

function _lenientParse(schema: any, data: any, defaultValue: any): any {
	const x = schema.safeParse(data)
	if (x.success) return x.data

	switch (schema.type) {
		case 'object': {
			if (data == null || typeof data !== 'object') return defaultValue
			const out: any = {}

			for (const key of Object.keys(schema.shape)) {
				out[key] = _lenientParse(schema.shape[key], data[key], defaultValue[key])
			}
			return out
		}
		case 'array': {
			if (!Array.isArray(data) || !data.length) return defaultValue
			const out: any[] = []

			const [defaultElement] = defaultValue

			for (const el of data) {
				try {
					const attempt = _lenientParse(schema.element, el, defaultElement)
					if (typeof attempt === 'undefined') continue

					out.push(attempt)
				} catch {
					// ignore errors
				}
			}
			return out
		}
		default: {
			return defaultValue
		}
	}
}
