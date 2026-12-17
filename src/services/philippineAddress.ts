export type PhilippineLocation = {
  code: string;
  name: string;
};

const PSGC_API = "https://psgc.gitlab.io/api";

function isPhilippineLocation(value: unknown): value is PhilippineLocation {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

export async function fetchPhilippineLocations(
  path: string,
  signal?: AbortSignal
): Promise<PhilippineLocation[]> {
  const response = await fetch(`${PSGC_API}/${path}`, { signal });
  if (!response.ok) {
    throw new Error(`Philippine address data request failed (${response.status}).`);
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || !payload.every(isPhilippineLocation)) {
    throw new Error("Philippine address data returned an invalid response.");
  }

  return payload;
}
