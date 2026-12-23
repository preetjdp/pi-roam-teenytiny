// Keeps the built page of Pi Roam on disk. A kept build is used only while
// each file that it read has the same bytes.
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { deserialize, serialize } from "node:v8";
import { FacetCache } from "@earendil-works/chord/plugins";

const dir = process.env.PI_ROAM_PREBUILT;
mkdirSync(dir, { recursive: true });
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const hashes = async (files) => hash(JSON.stringify(await Promise.all(files.map(async (f) => [f, hash(await readFile(f))]))));

export const memo = {
	async base(request, build) {
		const file = `${dir}/base-${hash(JSON.stringify([process.version, request]))}`;
		try {
			const kept = deserialize(await readFile(file));
			if ((await hashes([...kept.built.inputs.keys()])) === kept.inputs) return kept.built;
		} catch {}
		const built = await build();
		await writeFile(`${file}.tmp`, serialize({ built, inputs: await hashes([...built.inputs.keys()]) }));
		await rename(`${file}.tmp`, file);
		return built;
	},
};
export const facetCache = new FacetCache({ dir, under: ["/"] });
