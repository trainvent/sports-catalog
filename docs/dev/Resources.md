# Ressourcen für den Sportkatalog

| Was möchtest du prüfen? | Einstieg |
| --- | --- |
| Wie wird eine Variante ausgeführt? | [Bewegungen und Technik](#bewegungen-und-technik) |
| Welche Übung könnte die nächste Stufe sein? | [Progressionen und Trainingspläne](#progressionen-und-trainingspläne) |
| Wie erstellen andere Apps Trainingspläne? | [Software für Calisthenics und Krafttraining](#software-für-calisthenics-und-krafttraining) |
| Wie wird ein turnerisches Element eingeordnet? | [Klassifikation](#klassifikation) |
| Wie lassen sich Übungen und ihre Beziehungen beschreiben? | [Daten und Begriffe](#daten-und-begriffe) |

Beispiele für Kalender, Auswertungen und Trainingstagebücher in Obsidian findest du in den [Ressourcen für das Obsidian-Plugin Sports](../../../obsidian-sports-plugin/docs/dev/Resources.md).

## Bewegungen und Technik

- [Calisthenics.com](https://calisthenics.com/exercises/) – Fotos zum Vergleich von Körperhaltung, Griff und Geräteeinsatz.
- [Calisthenics Library](https://calisthenics-library.com/All-exercises) – Videos zu Bewegungsabläufen und Übergängen.

Die [Bewegungsreferenzen im Animationsprojekt](../../../sports-animations/docs/dev/movement-references.md) enthalten die Einzelquellen und Prüfschritte.

## Progressionen und Trainingspläne

| Quelle | Wofür sie sich eignet |
| --- | --- |
| [Overcoming Gravity](https://stevenlow.org/overcoming-gravity/) und [Stufentabellen](https://stevenlow.org/wp-content/uploads/2017/02/OG2ChartsPrint.pdf) | Übungsfolgen für Handstand, Handstand-Liegestütz, Lever und Planche nach Trainingsziel betrachten. |
| [Kinestet · Skill Tree](https://kinestet.pro/skill-tree) | Auf der interaktiven Karte verfolgen, welche Zwischenstufen vom Klimmzug zum Muscle-up führen und wo sich die Übungsfolgen verzweigen. |
| [r/bodyweightfitness](https://www.reddit.com/r/bodyweightfitness/wiki/exercises/pushup/) | Verzweigungen am Beispiel Liegestütz untersuchen. Nach der engen Variante führen unterschiedliche Wege etwa zu Ringen oder zur Pseudo Planche. |
| [Hybrid Calisthenics](https://www.hybridcalisthenics.com/pushups) | Einsteigerstufen und messbare Ziele für den Wechsel zur nächsten Variante vergleichen. |
| [GMB](https://gmb.io/progressions/) | Prüfen, wie sich Bewegungsumfang, Tempo, Handposition und Auflage innerhalb einer Übung verändern lassen. |
| [Lift Vault](https://liftvault.com/programs/bodyweight/reddit-recommended-bodyweight-workout-routine-spreadsheet/) · [Trainingsblatt 2018](https://docs.google.com/spreadsheets/d/1DzsqNZSO90rYpT7jCje2c92t-KZMbXC7MwPgg44tFUI/edit?gid=0#gid=0) | Tabellenbeispiel zur Recommended Routine von r/bodyweightfitness. In C23–T31 stehen 36 Stufen in neun Reihen. Übungsauswahl und Tagesprotokoll lassen sich auf demselben Blatt überblicken. |

**Für die Planung** kann eine Variante mehrere mögliche Nachfolger haben. Halte pro Übungsreihe das Ziel und die Quelle fest. Eine Übung mit Zusatzlast kann dieselbe Grundbewegung bleiben. Ob sie im Plan als nächste Stufe gilt, hängt vom jeweiligen Programm ab. Für einen konkreten Plan wähle nur die benötigten Stufen aus der vollständigen Reihe.

## Software für Calisthenics und Krafttraining

| Software | Was lohnt sich anzusehen? |
| --- | --- |
| [Caliverse](https://www.caliverse.app/) | Wie der achtwöchige Plan [Road to Ring Muscle Up](https://www.caliverse.app/training-plans/view/road-to-ring-muscle-up-236) die Übungen auf dem Weg zum Ring-Muscle-up verteilt. |
| [Boostcamp](https://www.boostcamp.app/) | Wie sich im [Plan-Editor](https://www.boostcamp.app/features/program-builder) eine Trainingswoche wiederholen oder einzelne Wochen unterschiedlich gestalten lassen. |
| [Liftosaur](https://www.liftosaur.com/) | Wie eigene Regeln für Gewicht und Wiederholungen die nächste Einheit bestimmen. |
| [StrengthLog](https://www.strengthlog.com/) | Wie die [Trainingspläne](https://www.strengthlog.com/training-programs/) nach Ziel und Erfahrungsstand gegliedert sind. |
| [Hevy](https://www.hevyapp.com/) | Wie [Hevy Trainer](https://help.hevyapp.com/hc/en-us/articles/38385724273047-Hevy-Trainer-Explained-How-It-Builds-Your-Workout-Program) aus persönlichen Angaben ein Programm erstellt und Gewichte anpasst. |

## Klassifikation

Für turnerische Elemente gilt die [Projektentscheidung zur FIG](../adr/0004-fig-gymnastic-classification.md). Zu jeder Zuordnung gehören Disziplin und Ausgabe des Regelwerks.

Bei der [Aerobic Gymnastics 2025–2028](https://www.worldgymnastics.sport/publicdir/rules/files/en_1.1%20-%20AER%20Code%20of%20Points%202025-2028.pdf) gehört der Liegestütz zur [Familie Dynamic Strength](https://www.fig-aerobic.com/Family-1-Dynamic-Strength-Base-Name-Push-Up-A-Frame-Straddle-Cut-Explosive-High-V-Explosive-Capoeira_a1864.html). Vergleiche [A101](https://www.fig-aerobic.com/A-101-PUSH-UP_a1649.html) und [A104](https://www.fig-aerobic.com/A-104-1-ARM-PUSH-UP_a1651.html) mit der [älteren Tabelle](https://www.fig-aerobic.com/PUSH-UP-FAMILY_a10.html), in der einzelne Nummern abweichen. Die Wettkampfwertung allein sagt nichts darüber aus, wann jemand die nächste Übung trainieren sollte.

## Daten und Begriffe

| Quelle | Verwendung im Projekt |
| --- | --- |
| [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) | Historische Herkunft von Übungsdaten. Für aktuelle Zuordnungen gelten die [Katalogeinträge](catalogue-data.md). |
| [EXMO](https://www.nature.com/articles/s41597-024-04217-9) | Begriffe für Übungen, Geräte und Trainingsvorgaben nachschlagen. |
| [LiFT](https://nkos.dublincore.org/2022NKOSworkshop/Coladangelo-Linked%20Fitness%20Training%20%28LiFT%29%20Ontology.pdf) | Modellierung von Beziehungen zwischen Bewegungen, Muskeln, Geräten, Routinen und Belegen untersuchen. |

Der [Calisthenics-Datensatz auf Hugging Face](https://huggingface.co/datasets/Martjn/calisthenics_exercises) enthält in der früheren Stichprobe falsch zugeordnete Bilder. Einzelne Hinweise daraus brauchen einen unabhängigen Beleg. Für Start Bodyweight, Cali Move und GymnasticBodies blieb die Prüfung der Programme offen.

[Varianten und Gerätekombinationen](../adr/0002-composable-exercise-configurations.md) lassen sich getrennt beschreiben. Bei einer Beziehung zwischen Übungen muss klar sein, ob es um eine Variante, eine Teilbewegung, einen ähnlichen Ablauf oder eine empfohlene Trainingsstufe geht. Geprüfte Quellen zu einzelnen Katalogeinträgen stehen im [Quellenverzeichnis](../../data/sources/references.json).

## Herkunft der Sammlung

- **Calisthenics-Recherche vom 6. Dezember 2026** aus `calisthenics-systems-review.md`. Für die Auswahl gelten die späteren Projektentscheidungen.
- **Lift-Vault-Abgleich vom 31. Dezember 2026** aus `Lift-Vault-Progressionen-2026-12-31.md`. Beide Berichte liegen lokal unter `~/Dokumente/Agenten/sports-catalog/`.
