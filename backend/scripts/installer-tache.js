// Crée (ou remplace) la tâche planifiée Windows « Inventaire Kablem » : au démarrage du serveur,
// sous le compte SYSTEM, sans fenêtre et sans limite de durée, elle lance scripts/service.js.
// À lancer en administrateur (fait par « Installer service Inventaire Kablem.bat »).
//   node backend/scripts/installer-tache.js            crée la tâche
//   node backend/scripts/installer-tache.js --xml      affiche seulement sa définition (essai)
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const NOM = 'Inventaire Kablem';
const BACKEND = path.join(__dirname, '..');
const xmlEchapper = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const xml = `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Inventaire Kablem : demarre au demarrage du serveur et se relance s'il s'arrete. Independant de Magasin Kablem.</Description>
  </RegistrationInfo>
  <Triggers>
    <BootTrigger>
      <Enabled>true</Enabled>
      <Delay>PT30S</Delay>
    </BootTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>S-1-5-18</UserId>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>7</Priority>
    <RestartOnFailure>
      <Interval>PT1M</Interval>
      <Count>999</Count>
    </RestartOnFailure>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xmlEchapper(process.execPath)}</Command>
      <Arguments>"${xmlEchapper(path.join(BACKEND, 'scripts', 'service.js'))}"</Arguments>
      <WorkingDirectory>${xmlEchapper(BACKEND)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`;

if (process.argv.includes('--xml')) {
  console.log(xml);
  process.exit(0);
}

const fichier = path.join(os.tmpdir(), 'tache-inventaire-kablem.xml');
fs.writeFileSync(fichier, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(xml, 'utf16le')]));
try {
  execFileSync('schtasks', ['/Create', '/TN', NOM, '/XML', fichier, '/F'], { stdio: 'inherit' });
} catch {
  process.exitCode = 1;
} finally {
  fs.unlinkSync(fichier);
}
