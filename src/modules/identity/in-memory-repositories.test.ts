import { describeIdentityRepositoryContract } from "../../../tests/contracts/identity-repositories.contract";
import { createInMemoryIdentityRepositories } from "./in-memory-repositories";

describeIdentityRepositoryContract("In-memory", async () =>
  createInMemoryIdentityRepositories(),
);
