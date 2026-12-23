import { contribute, defineFacet, plugin, SIGN_IN_STORAGE } from "@earendil-works/pi-roam/v1";
import { Http, type HttpRequest, PageHeadScripts, People, PublicAddresses } from "@earendil-works/pi-roam/v1/server";
import { SIGN_IN_PREFIX, SignInFlow, SignInProviders } from "@earendil-works/pi-roam/v1/server/sign-in";

const teenytiny = plugin("teenytiny.address");
const messages = teenytiny.messages({ en: { provider: "Teeny Tiny" } });
const PROVIDER = "teenytiny";

// The proxy of Teeny Tiny sets this header to the account of a signed-in
// member, only on a private port. It removes the copy of a client.
const USER_HEADER = "x-teenytiny-user";

// The page runs this when it has no sign-in: ask one time, then load again.
// One try in 10 s for each tab, so it cannot loop.
const SIGNED_OUT = `(() => {
	const KEY = "teenytiny.sign-in";
	if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 10_000) return;
	sessionStorage.setItem(KEY, String(Date.now()));
	const root = document.documentElement;
	root.hidden = true;
	fetch("${SIGN_IN_PREFIX}${PROVIDER}/", { method: "POST", signal: AbortSignal.timeout(10_000) })
		.then((res) => (res.ok ? res.json() : undefined))
		.then((answer) => {
			if (typeof answer?.token !== "string") throw new Error("no sign-in");
			localStorage.setItem("${SIGN_IN_STORAGE}", answer.token);
			location.reload();
		})
		.catch(() => { root.hidden = false; });
})();`;

/** The account that opened the page, or `undefined`: do not sign in. */
function account(request: HttpRequest): string | undefined {
	if (request.provenance.kind !== "remote") return undefined;
	// Two headers arrive as one value with a comma.
	const user = request.headers.get(USER_HEADER) ?? "";
	return /^[^\s,]+$/.test(user) ? user : undefined;
}

export default defineFacet((host) => {
	const { VM_URL = "", VM_ID, VM_DOMAIN } = process.env;
	const url = URL.canParse(VM_URL) ? new URL(VM_URL) : undefined;
	const hosts = new Set<string>();
	if (url?.host) hosts.add(url.host);
	if (VM_ID && VM_DOMAIN) for (const port of ["roam-", "8080-", ""]) hosts.add(`${port}${VM_ID}.${VM_DOMAIN}`);

	contribute(host, teenytiny.id("host"), (self) => {
		// The host names that Pi accepts, and the address in its invite links.
		self.contribute(Http, { hosts: [...hosts] });
		if (url?.host) self.contribute(PublicAddresses, { kind: "host", origin: url.origin });
		self.contribute(PageHeadScripts, { source: SIGNED_OUT, when: "signedOut" });
		self.contribute(SignInProviders, {
			name: PROVIDER,
			title: messages.message("provider"),
			routes: {
				// Pi refuses a POST from a different site before this code.
				"POST /": async (request, ctx) => {
					const subject = account(request);
					if (subject === undefined) return { kind: "error", status: 403 };
					const owner = await (await ctx.get(People, {})).owner({}, ctx);
					const flow = await ctx.get(SignInFlow, {});
					await flow.identify({ provider: PROVIDER, subject, person: owner.person }, ctx);
					const done = await flow.complete(
						{ provider: PROVIDER, subject, name: owner.name, makes: "none", label: "Teeny Tiny", kind: "browser" },
						ctx,
					);
					if (done.kind !== "signed-in") return { kind: "error", status: 403 };
					return { kind: "json", value: { token: done.issued.token }, headers: { "Cache-Control": "no-store" } };
				},
			},
		});
	});
});
