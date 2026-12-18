import { MongoClient } from "mongodb";
import dns from "dns";

dns.setDefaultResultOrder("ipv4first");

const uri = process.env.MONGODB_URI;

const options = {
	maxPoolSize: 10,
	minPoolSize: 0,
	serverSelectionTimeoutMS: 8000,
	socketTimeoutMS: 15000,
	family: 4,
};

function createClientPromise() {
	if (!uri) {
		return Promise.reject(
			new Error("MONGODB_URI no está definido en las variables de entorno.")
		);
	}

	const client = new MongoClient(uri, options);

	return client.connect().catch((error) => {
		global._mongoClientPromise = null;
		throw error;
	});
}

function getClientPromise() {
	if (!global._mongoClientPromise) {
		global._mongoClientPromise = createClientPromise();
	}

	return global._mongoClientPromise;
}

const clientPromise = {
	then(onFulfilled, onRejected) {
		return getClientPromise().then(onFulfilled, onRejected);
	},
	catch(onRejected) {
		return getClientPromise().catch(onRejected);
	},
	finally(onFinally) {
		return getClientPromise().finally(onFinally);
	},
};

export default clientPromise;
