const fs = require("fs");
const { MongoClient } = require("mongodb");

const env = Object.fromEntries(
	fs
		.readFileSync(".env.local", "utf8")
		.split(/\r?\n/)
		.filter((line) => line && !line.startsWith("#") && line.includes("="))
		.map((line) => {
			const index = line.indexOf("=");
			const key = line.slice(0, index);
			const value = line.slice(index + 1).replace(/^"|"$/g, "");
			return [key, value];
		})
);

const uri = env.MONGODB_URI;
const standardUri = uri.replace(
	/^mongodb\+srv:\/\/([^@]+)@cluster0\.nvsvtjk\.mongodb\.net\/([^?]*)(\?.*)?$/,
	"mongodb://$1@ac-iwmmaqp-shard-00-00.nvsvtjk.mongodb.net:27017,ac-iwmmaqp-shard-00-01.nvsvtjk.mongodb.net:27017,ac-iwmmaqp-shard-00-02.nvsvtjk.mongodb.net:27017/$2?ssl=true&replicaSet=atlas-k90fdo-shard-0&authSource=admin&retryWrites=true&w=majority"
);

async function tryConnect(label, connectionUri, options) {
	const client = new MongoClient(connectionUri, options);
	try {
		await client.connect();
		const ping = await client.db("comandas").command({ ping: 1 });
		console.log(label, "OK", ping.ok);
	} catch (error) {
		console.log(label, "FAIL", error.code, error.message.slice(0, 180));
	} finally {
		await client.close().catch(() => {});
	}
}

(async () => {
	await tryConnect("srv-default", uri, {
		serverSelectionTimeoutMS: 8000,
	});
	await tryConnect("srv-ipv4", uri, {
		serverSelectionTimeoutMS: 8000,
		family: 4,
	});
	await tryConnect("standard-ipv4", standardUri, {
		serverSelectionTimeoutMS: 8000,
		family: 4,
	});
})();
