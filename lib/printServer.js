const PRODUCTION_PRINT_URL =
	"https://mastiff-enabled-rationally.ngrok-free.app";

export function getPrintServerUrl() {
	if (process.env.NODE_ENV !== "production") {
		return "http://127.0.0.1:4000";
	}

	return (
		process.env.LOCAL_PRINT_URL?.trim().replace(/\/$/, "") ||
		PRODUCTION_PRINT_URL
	);
}

export function printHeaders() {
	return {
		"Content-Type": "application/json",
		"ngrok-skip-browser-warning": "true",
	};
}
