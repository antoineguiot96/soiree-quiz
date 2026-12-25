// Questions de départ. Antoine peut tout modifier dans /prepa.
const duel = (text, a, b) => ({ type: 'duel', text, options: [a, b] });
const qcm = (text, ...options) => ({ type: 'qcm', text, options });
const qui = (text) => ({ type: 'qui', text, options: [] });

export const main = [
  duel('Elle doit renoncer à l’un des deux pour toujours. Que garde-t-elle ?', 'Les spaghettis bolognaise', 'Le chocolat'),
  duel('Son dimanche matin parfait ?', 'Un café, un livre, personne', 'Un brunch avec tout le monde'),
  duel('Il ne reste que 20 € : elle craque pour quoi ?', 'Une nouvelle tasse', 'Un nouveau livre'),
  duel('Un week-end offert, elle choisit…', 'Retourner à Vresse-sur-Semois', 'Une ville inconnue'),
  duel('Il est minuit et le chapitre est haletant.', 'Elle finit le livre', 'Elle dort'),
  duel('Dans une romantasy, elle garde…', 'Le dragon', 'Le beau ténébreux'),
  duel('Après une grosse journée, il lui faut…', 'Un câlin de vingt minutes', 'Une tablette de chocolat'),
  duel('Le meilleur moment d’une soirée spritz ?', 'Le premier verre', 'Le « allez, un dernier »'),

  qcm('Elle lance « Minous, j’ai une idée ». Qu’est-ce qui suit ?', 'Un projet pour changer de vie', 'Quelque chose à manger', 'Tout réaménager à la maison', 'Un plan pour ce soir, là, maintenant'),
  qcm('Combien de tasses peut-elle encore acheter avant de dire stop ?', 'Aucune, promis', 'Cinq, raisonnablement', 'Une par mois jusqu’à 60 ans', 'Stop ? Quel stop ?'),
  qcm('Que compte-t-elle le plus souvent sans s’en rendre compte ?', 'Les marches', 'Les objets autour d’elle', 'Les jours avant un événement', 'L’argent dépensé'),
  qcm('Elle se lève pour aller chercher son café. Que se passe-t-il ?', 'Elle revient avec son café', 'Elle revient sans son café', 'Elle commence trois autres choses', 'On ne la revoit plus'),
  qcm('Quel pouvoir choisirait-elle dans une romantasy ?', 'Parler aux dragons', 'Lire dans les pensées', 'Arrêter le temps', 'Remplir sa tasse à l’infini'),
  qcm('À quel signe voit-on qu’un spritz était de trop ?', 'Elle danse, avec ou sans musique', 'Elle a une idée, puis dix', 'Elle dit « je vous aime » à tous', 'Elle jure que tout va bien'),
  qcm('Elle publie son premier livre. De quoi parle-t-il ?', 'D’un dragon et d’un amour impossible', 'D’oser changer de vie', 'De ses amis, noms à peine modifiés', 'D’un café où tout le monde se confie'),
  qcm('Antoine a oublié les câlins aujourd’hui. Elle fait quoi ?', 'Elle le lui dit, cash', 'Elle boude avec talent', 'Elle vient se servir', 'Elle dit « non non, rien »'),

  qui('Qui l’a le plus fait rire ?'),
  qui('Qui embarque-t-elle sur une île déserte ?'),
  qui('Qui finit toujours la soirée spritz en dernier ?'),
  qui('Qui deviendrait le héros de son roman ?'),
  qui('À qui confierait-elle son plus gros secret ?'),
];

export const reserve = [
  duel('Plutôt arriver…', 'Pile à l’heure, en courant', 'En avance, pour compter les gens'),
  duel('En fin de soirée, on la trouve…', 'En train de danser', 'En train de refaire le monde'),
  duel('Son café, elle le veut…', 'Dans la tasse parfaite', 'Tout de suite, peu importe la tasse'),

  qcm('Des poivrons se cachent dans son assiette. Elle…', 'Les trie un par un', 'Les refile à Antoine', 'Goûte par politesse', 'Change d’assiette, ni vu ni connu'),
  qcm('Qu’est-ce qui déclenche ses pires fous rires au bureau ?', 'Une blague nulle', 'Une réunion trop sérieuse', 'Un regard, un seul', 'Absolument rien'),
  qcm('Leur première sortie à Vresse-sur-Semois : que retient-elle surtout ?', 'Le paysage', 'Antoine', 'Le trac', 'Ce qu’ils ont mangé'),
  qcm('Si elle retournait en secondaire, elle…', 'Parlerait à Antoine plus tôt', 'Ferait plus de bêtises', 'Travaillerait un peu plus', 'Ne changerait rien'),
  qcm('À 60 ans, on la retrouve où ?', 'Dans son bureau d’écrivaine', 'Derrière le comptoir de son café-librairie', 'En voyage, quelque part', 'Ici, avec les mêmes amis'),

  qui('Qui appellerait-elle à 3 heures du matin ?'),
  qui('Qui survivrait le moins longtemps dans une romantasy ?'),
  qui('Qui mangerait son dernier carré de chocolat sans rien dire ?'),
  qui('Avec qui ouvrirait-elle un café ?'),
];
