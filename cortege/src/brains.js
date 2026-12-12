// Cerveaux maison : ils remplissent les lobbies et servent d'exemples.
export const HOUSE_BRAINS = {
  forge_lente: `# Forge lente

## Long terme
- plan A : laiton 4, rempart 2
- plan B : verre 4, rempart 2
- basculer si : rivaux(laiton) >= 2 et affinite(laiton) < 3
- niveau : 4 au tour 6, 5 au tour 9, 6 au tour 12, 7 au tour 16, 8 au tour 22
- favoris : colosse, poupee

## Moyen terme
- tout jouer : pv < 10 | épargne 0 | relances 12
- stabiliser : pv < 18 | épargne 10 | relances 4
- installation : tour <= 8 | épargne 10 | relances 1
- croisière : toujours | épargne 20 | relances 3

## Court terme
### installation
1. comportement fusion_avant_tout
2. SI boutique_plan ALORS acheter plan
### stabiliser
1. comportement renforcer
2. SI places_libres > 0 ALORS acheter meilleur
### tout jouer
1. comportement tout_jouer
### croisière
1. comportement renforcer
2. SI eclats > 50 ALORS xp
### toutes
1. SI banc >= 5 ALORS vendre inutile

## Combat
- rempart : devant, proche
- duelliste : devant, fragile
- arbaletrier : fond, souffleurs

## Philosophie
J'épargne pour les intérêts et je ne me bats pour le laiton que si personne ne me le dispute.`,

  rafale: `# Rafale d'osier

## Long terme
- plan A : osier 4, duelliste 4
- plan B : suie 2, duelliste 4
- basculer si : rivaux(osier) >= 2
- niveau : 4 au tour 3, 5 au tour 5, 6 au tour 8, 7 au tour 13
- favoris : phenix, bobine

## Moyen terme
- pression : tour <= 10 | épargne 0 | relances 4
- tout jouer : pv < 12 | épargne 0 | relances 15
- suite : toujours | épargne 10 | relances 3

## Court terme
### pression
1. comportement fusion_avant_tout
2. acheter plan
3. SI places_libres > 0 ALORS acheter meilleur
4. SI copies(bobine) >= 2 ALORS relancer jusqu'a bobine
### tout jouer
1. comportement tout_jouer
### suite
1. comportement renforcer
2. comportement chasse plan
### toutes
1. SI banc >= 4 ALORS vendre inutile

## Combat
- duelliste : devant, fragile
- rempart : devant, proche
- arbaletrier : fond, arbaletriers

## Philosophie
Frapper tôt, frapper fort, faire perdre des PV à tout le monde avant qu'ils ne s'installent.`,

  verrerie: `# Verrerie

## Long terme
- plan A : verre 4, souffleur 2
- plan B : porcelaine 2, souffleur 4
- basculer si : rivaux(verre) >= 2 et tour >= 6
- niveau : 4 au tour 5, 5 au tour 8, 6 au tour 11, 7 au tour 15, 8 au tour 20
- favoris : lanterne, vitrail

## Moyen terme
- début : tour <= 6 | épargne 10 | relances 1
- tout jouer : pv < 10 | épargne 0 | relances 10
- milieu : toujours | épargne 20 | relances 3

## Court terme
### début
1. comportement renforcer
2. SI places_libres > 0 ALORS acheter meilleur
### milieu
1. comportement renforcer
2. SI bonus(verre) < 2 ET eclats >= 30 ALORS relancer jusqu'a plan
### tout jouer
1. comportement tout_jouer

## Combat
- souffleur : fond, proche
- arbaletrier : fond, souffleurs
- rempart : devant, dangereux
- duelliste : flanc, fragile

## Philosophie
Des capacités qui explosent : je protège mes souffleurs et je laisse le verre faire le travail.`,

  cendres: `# Cendres

## Long terme
- plan A : suie 4, arbaletrier 2
- plan B : laiton 2, arbaletrier 4
- basculer si : rivaux(suie) >= 2 et affinite(suie) < 3
- niveau : 4 au tour 5, 5 au tour 7, 6 au tour 10, 7 au tour 14, 8 au tour 19
- favoris : ramoneur, forgeron

## Moyen terme
- tout jouer : pv < 12 | épargne 0 | relances 10
- installation : tour <= 7 | épargne 10 | relances 2
- traque : toujours | épargne 20 | relances 3

## Court terme
### installation
1. comportement fusion_avant_tout
2. acheter plan
3. SI places_libres > 0 ALORS acheter meilleur
### traque
1. comportement renforcer
2. SI copies(ramoneur) >= 1 ALORS relancer jusqu'a ramoneur
### tout jouer
1. comportement tout_jouer

## Combat
- arbaletrier : fond, fragile
- duelliste : flanc, arbaletriers
- rouage : milieu, proche
- souffleur : fond, proche

## Philosophie
Des tireurs qui se soignent en frappant. Je vise les fragiles et je tiens par le vol de vie.`,

  horloger: `# Horloger

## Long terme
- plan A : rouage 3, porcelaine 2
- plan B : rouage 3, laiton 2
- basculer si : rivaux(porcelaine) >= 2
- niveau : 4 au tour 4, 5 au tour 7, 6 au tour 10, 7 au tour 13, 8 au tour 18
- favoris : horloge, carillon

## Moyen terme
- début : tour <= 5 | épargne 0 | relances 1
- tout jouer : pv < 10 | épargne 0 | relances 10
- régulier : toujours | épargne 20 | relances 2

## Court terme
### début
1. acheter meilleur
2. comportement fusion_avant_tout
### régulier
1. comportement renforcer
2. SI eclats >= 40 ALORS xp
### tout jouer
1. comportement tout_jouer

## Combat
- rouage : milieu, dangereux
- rempart : devant, proche
- souffleur : fond, proche
- duelliste : devant, souffleurs

## Philosophie
Tout le monde tape plus vite chez moi. J'étourdis le plus dangereux et je laisse la mécanique tourner.`,

  opportuniste: `# Opportuniste

## Long terme
- niveau : 4 au tour 4, 5 au tour 6, 6 au tour 9, 7 au tour 12, 8 au tour 16

## Moyen terme
- tout jouer : pv < 12 | épargne 0 | relances 10
- normal : toujours | épargne 10 | relances 2

## Court terme
### toutes
1. comportement fusion_avant_tout
2. SI places_libres > 0 ALORS acheter meilleur
3. SI eclats >= 20 ET boutique_plan ALORS acheter plan
4. SI banc >= 5 ALORS vendre inutile

## Philosophie
Pas de plan : j'achète ce qui est cher et ce qui fusionne.`,
};
