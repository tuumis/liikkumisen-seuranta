// Tallentamattomat muutokset (24.12.2026): lomake ilmoittaa vahdin, ja näkymästä poistuminen kulkee `guardLeave`n
// kautta. Vahti kysyy käyttäjältä ja jatkaa vasta, kun muutokset on tallennettu tai hylätty.

type Guard = (proceed: () => void) => void;
let guard: Guard | null = null;

export function setLeaveGuard(g: Guard | null): void {
  guard = g;
}

/** Jatkaa heti, jos tallentamattomia muutoksia ei ole; muuten lomake kysyy ensin. */
export function guardLeave(proceed: () => void): void {
  if (guard) guard(proceed);
  else proceed();
}
