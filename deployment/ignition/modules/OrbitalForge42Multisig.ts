import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";
import OrbitalForge42Module from "./OrbitalForge42.js";

export default buildModule("OrbitalForge42MultisigModule", (m) => {
  // Reuses the token deployment: already in the journal on Sepolia, deployed first locally
  const { forge } = m.useModule(OrbitalForge42Module);

  // The three signers, from the parameters file (the token owner is not one of them)
  const signers = m.getParameter("signers");

  const multisig = m.contract("OrbitalForge42Multisig", [forge, signers]);

  // Handing ownership over is done by hand, not by this module
  return { forge, multisig };
});
