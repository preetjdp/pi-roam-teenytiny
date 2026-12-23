import { contribute, defineFacet, plugin } from "@earendil-works/pi-roam/v1";
import { Http, PublicAddresses } from "@earendil-works/pi-roam/v1/server";

// The host name that Pi accepts, and the address in its invite links.
export default defineFacet((host) => {
	const { host: name, origin } = new URL(process.env.VM_URL!);
	contribute(host, plugin("teenytiny.address").id("host"), (self) => {
		self.contribute(Http, { hosts: [name] });
		self.contribute(PublicAddresses, { kind: "host", origin });
	});
});
