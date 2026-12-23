import { contribute, defineFacet, plugin, SIGN_IN_STORAGE } from "@earendil-works/pi-roam/v1";
import { Http, PageHeadScripts, People, PublicAddresses } from "@earendil-works/pi-roam/v1/server";
import { SignIns } from "@earendil-works/pi-roam/v1/server/sign-in";

const SIGN_IN = "/teenytiny/sign-in";

// Runs before Pi looks for a sign-in. The request is synchronous: the page
// waits for it, and starts signed in.
const script = `(() => {
	if (localStorage.getItem("${SIGN_IN_STORAGE}")) return;
	const request = new XMLHttpRequest();
	request.open("POST", "${SIGN_IN}", false);
	request.send();
	if (request.status === 200) localStorage.setItem("${SIGN_IN_STORAGE}", JSON.parse(request.responseText));
})();`;

export default defineFacet((host) => {
	const { host: name, origin } = new URL(process.env.VM_URL!);
	contribute(host, plugin("teenytiny").id("host"), (self) => {
		// The host name that Pi accepts, and the address in its invite links.
		self.contribute(PublicAddresses, { kind: "host", origin });
		self.contribute(PageHeadScripts, { source: script, when: "always" });
		self.contribute(Http, {
			hosts: [name],
			routes: {
				[`POST ${SIGN_IN}`]: {
					public: true,
					handler: async (request, ctx) => {
						// Only the teenytiny proxy can set this header: a member of the
						// workspace opened the private address.
						const user = request.headers.get("x-teenytiny-user");
						if (!user) return { kind: "error", status: 403 };
						const owner = await (await ctx.get(People, {})).owner({}, ctx);
						const { token } = await (await ctx.get(SignIns, {})).issue(
							{ person: owner.person, name: owner.name, provider: "teenytiny", subject: user, label: "teenytiny", kind: "browser" },
							ctx,
						);
						return { kind: "json", value: token };
					},
				},
			},
		});
	});
});
