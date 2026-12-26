// Questions de départ. Antoine peut tout modifier dans la page de préparation.
const duel = (text, a, b) => ({ type: 'duel', text, options: [a, b] });
const qui = (text) => ({ type: 'qui', text, options: [] });
const nombre = (text) => ({ type: 'nombre', text, options: [] });
const defi = (text) => ({ type: 'defi', text, options: [] });
// Défi pour deux : Margot désigne les deux personnes, la salle dit si c'est réussi.
const choix = (text) => ({ type: 'choix', text, options: [] });
// Question ouverte : Margot écrit sa réponse, « options » contient les fausses réponses.
const libre = (tag, text, ...options) => ({ type: 'libre', tag, text, options });

export const main = [
  duel('Elle doit renoncer à l’un des deux pour toujours. Que garde-t-elle ?', 'Les spaghettis bolognaise', 'Le chocolat'),
  duel('Elle peut revivre une journée. Laquelle ?', 'Une journée d’école à 15 ans', 'Une journée d’études à 20 ans'),
  duel('Il ne reste que 20 € : elle craque pour quoi ?', 'Une nouvelle tasse', 'Un nouveau livre'),
  duel('Une amie ne donne plus de nouvelles depuis un mois.', 'Elle lui écrit', 'Elle attend un signe'),
  duel('Il est minuit et le chapitre est haletant.', 'Elle finit le livre', 'Elle dort'),
  duel('Pour fêter ses 30 ans, son cœur balance entre…', 'Une grande fête avec tout le monde', 'Un week-end à trois ou quatre'),

  libre('jeunesse', 'À 15 ans, quel métier voulait-elle faire ?', 'Vétérinaire', 'Institutrice', 'Journaliste', 'Architecte d’intérieur', 'Avocate', 'Fleuriste'),
  libre('etudes', 'Que mangeait-elle le plus souvent pendant ses études ?', 'Des pâtes au fromage', 'Des croque-monsieur', 'Un durum', 'Des céréales au souper', 'De la soupe en sachet', 'Des tartines au choco'),
  libre('travail', 'Que fait-elle en premier en arrivant au travail ?', 'Elle lance la machine à café', 'Elle fait le tour des collègues', 'Elle relit sa liste', 'Elle raconte sa soirée', 'Elle cherche sa tasse', 'Elle ouvre ses mails en soupirant'),
  libre('famille', 'Quelle phrase répète-t-elle le plus à la maison ?', 'Où est ma tasse ?', 'Qui a laissé ça ici ?', 'J’arrive dans deux minutes', 'Je compte jusqu’à trois', 'Qui veut un câlin ?', 'On mange quoi ce soir ?'),
  libre('privee', 'Que fait-elle quand elle a une heure rien que pour elle ?', 'Un bain avec un livre', 'Une sieste', 'Un café en silence', 'Du shopping en ligne', 'Un épisode, puis trois', 'Rien, et elle adore ça'),
  libre('jeunesse', 'Quelle chanson connaissait-elle par cœur à l’adolescence ?', 'Umbrella, de Rihanna', 'Je veux, de Zaz', 'Hot n Cold, de Katy Perry', 'Alors on danse, de Stromae', 'Viva la vida, de Coldplay', 'Relax, take it easy, de Mika'),
  libre('etudes', 'Quelle était sa meilleure excuse pour ne pas étudier ?', 'Ranger toute sa chambre', 'Finir un dernier chapitre', 'Refaire son planning en couleurs', 'Une sieste de dix minutes', 'Un café avec une copine', 'Trier ses photos'),
  libre('travail', 'Quelle phrase dit-elle le plus souvent au bureau ?', 'On se prend un café ?', 'J’ai une idée', 'Attends, je note', 'C’est déjà vendredi ?', 'Qui a pris ma tasse ?', 'Deux minutes et j’arrive'),
  libre('famille', 'Quelle tradition familiale ne raterait-elle pour rien au monde ?', 'Le réveillon de Noël', 'Les crêpes du dimanche', 'Une semaine à la mer', 'Le souper du vendredi', 'La photo de famille ratée', 'La soirée jeux de société'),
  libre('privee', 'Quel petit défaut d’Antoine la fait craquer malgré tout ?', 'Il explique tout avec des maths', 'Il crée une application pour tout', 'Il commence dix projets', 'Il rit à ses propres blagues', 'Il automatise toute la maison', 'Il oublie ce qu’il cherchait'),

  qui('Qui l’a le plus fait rire ?'),
  qui('Qui a le plus changé depuis leur rencontre ?'),
  qui('Qui connaît le dossier le plus gênant sur elle ?'),
  qui('Qui finit toujours la soirée spritz en dernier ?'),
  qui('À qui confierait-elle son plus gros secret ?'),

  nombre('Combien de tasses y a-t-il chez elle ?'),
  nombre('Combien de cafés boit-elle en une semaine ?'),
  nombre('Combien de livres a-t-elle lus cette année ?'),
  nombre('Combien de photos y a-t-il dans son GSM ?'),
  nombre('À quel âge a-t-elle bu son premier café ?'),

  defi('Imiter Margot qui annonce : « Minous, j’ai une idée ! »'),
  defi('Vendre un paquet de poivrons à Margot, qui les déteste. Vingt secondes chacun.'),
  defi('Mimer Margot avant son premier café du matin.'),

  choix('Chanter « Joyeux anniversaire » à Margot, un mot chacun à tour de rôle.'),
  choix('Citer dix qualités de Margot en trente secondes, sans en répéter une.'),
  choix('Servir un café imaginaire à Margot, comme dans un palace cinq étoiles.'),
  choix('Jouer une scène de romantasy : l’un fait le dragon, l’autre l’héroïne.'),
  choix('Garder son sérieux trente secondes pendant que Margot essaie de les faire rire.'),
];

export const reserve = [
  duel('Son café, elle le veut…', 'Dans la tasse parfaite', 'Tout de suite, peu importe la tasse'),
  duel('En fin de soirée, on la trouve…', 'En train de danser', 'En train de refaire le monde'),
  duel('Le meilleur moment d’une soirée spritz ?', 'Le premier verre', 'Le « allez, un dernier »'),

  libre('jeunesse', 'Quelle bêtise n’a-t-elle jamais racontée à ses parents ?', 'Être sortie par la fenêtre', 'Avoir signé un mot à leur place', 'Avoir brossé un cours', 'Avoir accusé le chat', 'Avoir goûté tout le bar du salon', 'S’être teint les cheveux en cachette'),
  libre('etudes', 'Quel souvenir d’examen la fait encore frémir ?', 'S’être trompée de local', 'Avoir étudié le mauvais chapitre', 'Un trou noir à l’oral', 'Un réveil qui n’a pas sonné', 'Un bic vide en plein milieu', 'Un fou rire devant le prof'),
  libre('travail', 'Qu’a-t-elle toujours sur son bureau ou dans son sac ?', 'Un livre entamé', 'Une tasse de trop', 'Du chocolat d’urgence', 'Trois listes à cocher', 'Une crème pour les mains', 'Des biscuits à partager'),
  libre('jeunesse', 'Quel a été son pire look d’adolescente ?', 'Un jean à paillettes', 'Une frange coupée maison', 'Des mèches de couleur', 'Des ballerines avec tout', 'Un bandeau trop large', 'Des sourcils trop épilés'),
  libre('jeunesse', 'Quel poster avait-elle dans sa chambre ?', 'Robert Pattinson', 'Un cheval au galop', 'Tokio Hotel', 'New York la nuit', 'Zac Efron', 'Des chatons'),
  libre('etudes', 'Quel cours aurait-elle supprimé pendant ses études ?', 'Les statistiques', 'La philosophie', 'Le droit', 'Le néerlandais', 'La méthodologie', 'L’économie'),
  libre('etudes', 'Quel était son carburant pendant les examens ?', 'Le café, sans compter', 'Le thé glacé', 'Les biscuits au chocolat', 'Les bonbons acides', 'Les boissons énergisantes', 'Le stress, tout simplement'),
  libre('travail', 'Qu’est-ce qui déclenche ses pires fous rires au bureau ?', 'Un mail envoyé à la mauvaise personne', 'Un lapsus en réunion', 'L’imprimante', 'Un regard entre collègues', 'Un micro resté allumé', 'Un surnom secret'),
  libre('travail', 'Si elle changeait de vie demain, ce serait pour…', 'Écrire un roman', 'Ouvrir un café-librairie', 'Faire le tour du monde', 'Devenir coach de vie', 'Créer ses propres tasses', 'Élever des chèvres'),
  libre('famille', 'Quel plat de famille la ramène en enfance ?', 'Les boulets-frites', 'Le vol-au-vent', 'La soupe de mamie', 'Les gaufres maison', 'Le gratin de chicons', 'Le rôti du dimanche'),
  libre('famille', 'De qui tient-elle son petit côté fofolle ?', 'De sa maman', 'De son papa', 'De sa grand-mère', 'D’une tante', 'De personne, c’est un modèle unique', 'De tout le monde à la fois'),
  libre('privee', 'Quel petit achat garde-t-elle secret ?', 'Encore une tasse', 'Trois livres d’un coup', 'Une robe jamais portée', 'Du chocolat bien caché', 'Un abonnement oublié', 'Une bougie hors de prix'),
  libre('privee', 'À quoi pense-t-elle avant de s’endormir ?', 'À sa liste du lendemain', 'À son roman en cours', 'À ce qu’elle mangera demain', 'À une idée géniale', 'À un vieux moment gênant', 'À rien, elle dort déjà'),

  qui('Qui appellerait-elle à 3 heures du matin ?'),
  qui('Avec qui ouvrirait-elle un café ?'),
  qui('Qui deviendrait le héros de son roman ?'),
  qui('Qui l’a le plus surprise à la première rencontre ?'),

  nombre('Combien de paires de chaussures a-t-elle ?'),
  nombre('Combien de pays a-t-elle visités ?'),
  nombre('Combien d’alarmes sont enregistrées dans son GSM ?'),

  defi('Raconter une romantasy inventée, en vingt secondes, avec un dragon.'),
  defi('Faire un compliment à Margot sans rire, pendant que l’autre essaie de vous faire rire.'),
  defi('Danser dix secondes comme Margot en fin de soirée.'),

  choix('Faire deviner un film à Margot en le mimant à deux, en trente secondes.'),
  choix('Inventer et déclamer le slogan du futur café de Margot.'),
  choix('Danser comme deux robots qui découvrent le spritz.'),
  choix('Raconter leur meilleur souvenir avec Margot, une phrase chacun.'),
];

// Textes de la première version : retirés d'une préparation déjà enregistrée, les ajouts d'Antoine restent.
export const old = ["Elle doit renoncer à l’un des deux pour toujours. Que garde-t-elle ?", "Son dimanche matin parfait ?", "Il ne reste que 20 € : elle craque pour quoi ?", "Un week-end offert, elle choisit…", "Il est minuit et le chapitre est haletant.", "Dans une romantasy, elle garde…", "Après une grosse journée, il lui faut…", "Le meilleur moment d’une soirée spritz ?", "Elle lance « Minous, j’ai une idée ». Qu’est-ce qui suit ?", "Combien de tasses peut-elle encore acheter avant de dire stop ?", "Que compte-t-elle le plus souvent sans s’en rendre compte ?", "Elle se lève pour aller chercher son café. Que se passe-t-il ?", "Quel pouvoir choisirait-elle dans une romantasy ?", "À quel signe voit-on qu’un spritz était de trop ?", "Elle publie son premier livre. De quoi parle-t-il ?", "Antoine a oublié les câlins aujourd’hui. Elle fait quoi ?", "Qui l’a le plus fait rire ?", "Qui embarque-t-elle sur une île déserte ?", "Qui finit toujours la soirée spritz en dernier ?", "Qui deviendrait le héros de son roman ?", "À qui confierait-elle son plus gros secret ?", "Plutôt arriver…", "En fin de soirée, on la trouve…", "Son café, elle le veut…", "Des poivrons se cachent dans son assiette. Elle…", "Qu’est-ce qui déclenche ses pires fous rires au bureau ?", "Leur première sortie à Vresse-sur-Semois : que retient-elle surtout ?", "Si elle retournait en secondaire, elle…", "À 60 ans, on la retrouve où ?", "Qui appellerait-elle à 3 heures du matin ?", "Qui survivrait le moins longtemps dans une romantasy ?", "Qui mangerait son dernier carré de chocolat sans rien dire ?", "Avec qui ouvrirait-elle un café ?"];
