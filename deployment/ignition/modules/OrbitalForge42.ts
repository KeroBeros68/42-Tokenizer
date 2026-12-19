import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("OrbitalForge42Module", (m) => {
  const forge = m.contract("OrbitalForge42", [m.getParameter("initialOwner")]);

  return { forge };
});