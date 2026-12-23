import { providerPostalAddress } from "./contact";

/** The provider's postal address, or that it is still to come. */
export function PostalAddress() {
  return (
    <p>
      Postal address:{" "}
      {providerPostalAddress ?? "to be added before the service opens"}.
    </p>
  );
}
