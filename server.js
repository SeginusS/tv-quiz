const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(__dirname));

const rooms = {};
const QUESTION_SECONDS = 50;
// Έξτρα δευτερόλεπτα ΜΟΝΟ για τις ερωτήσεις με πληκτρολόγηση (type: "text").
// Μπορείς να βάλεις και δική της τιμή σε μία ερώτηση με  extraSeconds: 15
const TEXT_EXTRA_SECONDS = 10;

// ΠΩΣ ΓΡΑΦΕΤΑΙ ΕΡΩΤΗΣΗ ΜΕ ΠΛΗΚΤΡΟΛΟΓΗΣΗ (οι υπόλοιπες μένουν όπως είναι):
//   {
//     type: "text",
//     question: "Ποια είναι η πρωτεύουσα της Ελλάδας;",
//     imageUrl: "",                       // προαιρετικό, όπως και στις άλλες
//     answers: ["Αθήνα", "Athens"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
//     display: "Αθήνα",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
//     explanation: "..."                  // προαιρετικό, όπως και στις άλλες
//   }
// Δεν χρειάζεται options ούτε correct. Δεν μετράνε τόνοι, κεφαλαία/πεζά και σημεία στίξης.

// Κανονικοποίηση κειμένου: χωρίς τόνους, πεζά, ς=σ, χωρίς σημεία στίξης/πολλαπλά κενά
function normalizeAnswer(text) {
  return String(text == null ? '' : text)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function isTextQuestion(q) {
  return !!q && q.type === 'text';
}

function questionSeconds(q) {
  if (!isTextQuestion(q)) return QUESTION_SECONDS;
  const extra = Number.isFinite(q.extraSeconds) ? q.extraSeconds : TEXT_EXTRA_SECONDS;
  return QUESTION_SECONDS + extra;
}

const levelsOrder = ["90%", "80%", "70%", "60%", "50%", "40%", "30%", "20%", "10%", "5%", "1%"];

const pointsPerLevel = {
  "90%": 50, "80%": 70, "70%": 100, "60%": 150, "50%": 200,
  "40%": 300, "30%": 400, "20%": 500, "10%": 700, "5%": 1000, "1%": 2000
};

const questionsByLevel = {
  "90%": [
{
    question: "[90%] Ποια από τις τέσσερις μύτες δεν αναπνέει;" ,
    imageUrl: "",
    options: {
      A: { type: "image", value: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSQgAuWFqOfIiLx5jJARCyH_Nv4xFK7FksIdK5xa3QdeUHF_Os9GBAiVR8&s=10"},
      B: { type: "image", value: "https://thumbs.dreamstime.com/b/none-188018600.jpg"},
      C: { type: "image", value: "https://www.tanea.gr/wp-content/uploads/2011/04/pig.jpg"},
      D: { type: "image", value: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTjYSCLoB9nwvgcQOXr6YjHQXCpatHlm5PdV-MZceek6DnpU1XOGMqMomAg&s=10"}
          },
          correct: "D"
  },

    {
    question: "[90%] Ποιος από τους παρακάτω κόμπους χρειάζεται μόνο ένα σχοινί για να γίνει;" ,
    imageUrl: "eikones/kompoi.jpg",
    options: {
      A: "Α",
      B: "Β",
      C: "Γ",
      D: "ΚΑΝΕΝΑΣ"
          },
          correct: "A",
      explanationImageUrl: "eikones/kompoieks.jpg" 
  },

    {
       type: "text",
       question: "[90%] Τι περισσεύει σε αυτό το τάβλι;",
       imageUrl: "eikones/tavli.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Το ζάρι", "Ζάρι", "Ζάρια", "Ένα ζάρί"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Το ζάρι",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
     },

  {
    question: "[90%] Τέσσερις άνθρωποι βρίσκονται μέσα στον λαβύρυνθο και προσπαθούν να φτάσουν στο κέντρο. Ποιος πηγαίνει λάθος;",
    imageUrl: "eikones/maze.jpg",
    options: {
        A: "A",
        B: "B",
        C: "C",
        D: "D", },
    correct: "B"
   },

    {
    question: "[90%] Ποιο από τα τρια παιδιά θα φτάσει στο σπίτι;",
    imageUrl: "eikones/spiti.jpg",
    options: {
        A: "ΜΑΡΙΑ",
        B: "ΓΙΩΡΓΟΣ",
        C: "ΔΗΜΗΤΡΑ",
        D: "ΚΑΝΕΝΑ", },
    correct: "B",
    explanationImageUrl: "eikones/spitieks.jpg" 
   },

  {
    question: "[90%] Σε ποια εικόνα κρύβεται ο σκίουρος;",
    imageUrl: "",
    options: {
        A: { type: "image", value: "eikones/kamila.jpg" },
        B: { type: "image", value: "eikones/skiouros.jpg" },
        C: { type: "image", value: "eikones/gata.jpg" },
        D: { type: "image", value: "/eikones/papia.jpg"},
          },
    correct: "B"
  }

  ],

  "80%": [
      {
          question: "[80%] Ποιος θα ήταν αδύνατο να παραμείνει στην θέση που φωτογραφήθηκε για παραπάνω από 1 δευτερόλεπτο;", imageUrl: "", options: {
              A: { type: "image", value: "eikones/screenshot-2026-10-10-000859.jpg" },
              B: { type: "image", value: "eikones/screenshot-2026-10-10-000927.jpg" },
              C: { type: "image", value: "eikones/screenshot-2026-10-10-000959.jpg" },
              D: { type: "image", value: "/eikones/screenshot-2026-10-10-001018.jpg"},
          },
          correct: "D"
      },

    {
      question: "[80%] Αν κόψουμε την παρακάτω τούρτα στην μέση, τι σχήμα θα εμφανιστεί στην καθεμία μεριά;", imageUrl: "eikones/tourtaki.jpg",
    options: {
      A: "ΚΥΚΛΟΣ", B: "ΗΜΙΚΥΚΛΙΟ", C: "ΤΕΤΡΑΓΩΝΟ", D: "ΤΡΙΓΩΝΟ",
             },
      correct: "D",
      explanationImageUrl: "eikones/tourtakieks.jpg"         
    },

    {
      question: "[80%] Ποιο από τα παρακάτω αντικείμενα δεν χρησιμεύει, για να ανοίξει κάτι;", imageUrl: "eikones/antikeimena.jpg",
    options: {
      A: "ΑΝΟΙΧΡΗΤΙ", B: "ΜΑΞΙΛΑΡΙ", C: "ΠΛΑΣΤΗΣ", D: "ΚΑΝΕΝΑ",
             },
      correct: "B",
      explanationImageUrl: "eikones/antikeimenaeks.jpg"         
    },

    {
       type: "text",
       question: "[80%] Η αθλήτρια με τον αριθμό 1 τερμάτισε πρώτη, ενώ ο αθλητής με την γκρι μπλούζα τερμάτισε δεύτερος. Ποιον αριθμό έχει η μπλούζα του δεύτερου αθλητή;",
       imageUrl: "eikones/athlites.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["42", "Το 42", "Σαρανταδύο", "Το Σαράνταδυο"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "42",
       explanationImageUrl: "eikones/athliteseks.jpg"    
      // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
     },

      {
          question: "[80%] Ο Γιώργος πάντα ζωγραφίζει έναν κύκλο. Ο Γιώργος ποτε δεν ζωγραφίζει τετράγωνα. Ο Γιώργος πάντα ζωγραφίζει τέσσερα τρίγωνα. Ποια από τις παρακάτω εικόνες είναι πίνακας του Γιώργου;",
          options: {
            A: {type: "image", value: "eikones/giorgos.jpg"},
            B: {type: "image", value: "eikones/giorgos1.jpg" },
            C: { type: "image", value: "eikones/giorgos2.jpg" },
            D: { type: "image", value: "/eikones/giorgos0.jpg"},
             },
          correct: "D"
     },

    {
      question: "[80%] Ποιο ζώο κρύβεται στην εικόνα;", imageUrl: "eikones/gatak.jpg",
    options: {
      A: "ΣΚΥΛΟΣ", B: "ΓΑΤΑ", C: "ΑΛΟΓΟ", D: "ΜΥΓΑ",
             },
      correct: "B",
      explanationImageUrl: "eikones/gatakeks.jpg"         
    }

  ],

  "70%": [
      {
          question: "[70%] Ποιο από τα παρακάτω ζώα δεν υπάρχει στον πίνακα;", imageUrl: "eikones/screenshot-2026-10-10-111113.jpg",
          options: { A: "Σκύλος", B: "Γάτα", C: "Λιοντάρι", D: "Ασβός" },
          correct: "C",
          explanation: "Στον πίνακα δεν υπάρχει το Λιοντάρι",
          explanationImageUrl: "https://lh3.googleusercontent.com/d/1yp6Q7N20NVZiXZkrxvrOgKwvpFy-dfWp" // Προαιρετικό
      },

    {
        question: "[70%] Ποια πρόταση είναι σωστή;",
        imageUrl: "eikones/aygo.jpg",
        options: { A: "Α", B: "Β", C: "Γ", D: " " },
        correct: "C",
        explanation: "Ο Κρόκος του αυγού δεν είναι άσπρος.",
        explanationImageUrl: "eikones/aygoeks.jpg"
      },
    

      {
        question: "[70%] Πόσα τετράγωνα υπάρχουν σε αυτό το μοτίβο",
        imageUrl: "eikones/tetragona.jpg",
        options: { A: "0", B: "2", C: "4", D: "6" },
        correct: "C"
      },

    {
        question: "[70%] Απόψε το βράδυ έχετε ραντεβού με τον/την σύντροφο σου. Θα βγείτε για φαγητό, αλλά εσύ δεν τρως κρέας. Ποια επιλογή του μενού θα επιλέξεις;",
        imageUrl: "eikones/menu.jpg",
        options: { A: "Α", B: "Β", C: "Γ", D: "ΚΑΜΙΑ" },
        correct: "C",
        explanationImageUrl: "eikones/menueks.jpg"
      },
    
    {
       type: "text",
       question: "[70%] Πόσες γέφυρες προκύπτουν στην φωτογραφία;",
       imageUrl: "eikones/gefira.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["2", "Δυο"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "2",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/gefiraeks.jpg"
     },

      {
        question: "[70%] Η Μένια θέλει να ανοίξει το κινητό του άντρα της, αλλά είναι κλειδωμένο. Παρατηρεί την συγκεκριμένη φωτογραφία στην κλειδωμένη οθόνη. Ποιός είναι ο κωδικός;",
        imageUrl: "eikones/kodikos.jpg",
        options: { A: "0232", B: "5052", C: "0330", D: "5023" },
        correct: "A",
        explanation: "0232",
        explanationImageUrl: "eikones/kodikoseks.jpg"
        }  

    


  ],
  "60%": [
      {
          question: "[60%] Ποιο γλειφιτζούρι συμπληρώνει την εικόνα;", imageUrl: "eikones/screenshot-2026-10-10-111624.jpg",
          options: {
              A: { type: "image", value: "eikones/screenshot-2026-10-10-111740.jpg" },
              B: { type: "image", value: "eikones/screenshot-2026-10-10-111702.jpg" },
              C: { type: "image", value: "eikones/screenshot-2026-10-10-111800.jpg" },
              D: { type: "image", value: "eikones/screenshot-2026-10-10-111819.jpg" }
          },
          correct: "A",
          explanation: "Κάθε γλειφιτζούρι στην επάνω σειρά έχει από κάτω το καθρέπτισμα του",
          explanationImageUrl: "https://lh3.googleusercontent.com/d/1sDvbmPeC1C57F52FOHdqbggdHeEI5vV8" // Προαιρετικό
      },

    {
       type: "text",
       question: "[60%] Ένας παραγωγός μελιού δίνει μικρές ποσότητες σε ένα μινι μάρκετ της πόλης του. Από την τελευταία αποστολή, του γύρισαν πίσω δύο βάζα μέλι. Ποια ήταν;",
       imageUrl: "eikones/meli.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["2 6", "Δύο και έξι", "2,6", "2-6", "26", "Δύο, έξι", "2 και 6"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "2 και 6",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/melieks.jpg"
     },

    {
      question: "[60%] Αν οι τρύπες στα γράμματα ήταν γκολ που έβαλε η κάθε ομάδα, ποια θα κέρδιζε;", imageUrl: "eikones/panath.jpg",
      options: { A: "Παναθηναϊκός", B: "Ολυμπιακός", C: " ", D: " "  },
      correct: "A",
      explanationImageUrl: "eikones/panathaeks.jpg"
    },

    {
       type: "text",
       question: "[60%] Ποια νότα προκύπτει από την παρακάτω αφαίρεση;",
       imageUrl: "eikones/nota.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Λα", "Η Λα"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Λα",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanation: "Κρεμάλα-Κρέμα=Λα",                 // προαιρετικό, όπως και στις άλλες
       explanationImageUrl: "eikones/notaeks.jpg"
      
     },

    {
      question: "[60%] Ποια είναι η χρονική ακολουθία στο άλμα του Μιλτιάδη Τεντόγλου;", imageUrl: "eikones/tentoglou.jpg",
      options: { A: "ΑΒΓ", B: "ΒΑΓ", C: "ΒΓΑ", D: "ΚΑΜΙΑ"  },
      correct: "B",
      explanationImageUrl: "eikones/tentogloueks.jpg"
    },

    {
      question: "[60%] Με ποιο από τα τρία σετ ακουστικών δεν μπορείς να ακούσεις μουσική;", imageUrl: "eikones/akoustika.jpg",
      options: { A: "ΑΣΠΡΟ", B: "ΜΠΛΕ", C: "ΚΙΤΡΙΝΟ", D: "ΚΑΝΕΝΑ"  },
      correct: "C",
      explanation: "Το καλώδιο των κίτρινων ακουστικών είναι κομμένο",
      explanationImageUrl: "eikones/akoustikaeks.jpg"
    }



  ],
  "50%": [
      {
          question: "[50%] Ποιος χρωματικός κύκλος απεικονίζει τα χρώματα στη φουσκωτή πυραμίδα;", imageUrl: "https://lh3.googleusercontent.com/d/14D_ZSKJVEgYztZE4yI1ZZCYHJSy6qMIH",
          options: {
              A: { type: "image", value: "eikones/screenshot-2026-10-10-112539.jpg" },
              B: { type: "image", value: "eikones/screenshot-2026-10-10-112600.jpg" },
              C: { type: "image", value: "eikones/screenshot-2026-10-10-112619.jpg" },
              D: { type: "image", value: "eikones/screenshot-2026-10-10-112635.jpg" }
          },
          correct: "C",
          explanationImageUrl: "https://lh3.googleusercontent.com/d/1q0wYIkWknt56MxARzMePpWaOtDJ9EF8O" // Προαιρετικό
      },

    {
      question: "[50%] Βρίσκεσαι στον κόκκινο κύκλο και κινείσαι με κατεύθυνση το βέλος. Σε ποιό βέλος θα καταλήξεις, αν ακολουθήσεις τις οδηγίες; Στον 1ο δρόμο στρίψε δεξιά - Στον 2ο δρόμο αριστερά - Στον 1ο δρόμο αριστερά - και στον 2ο δρόμο δεξιά. ", imageUrl: "eikones/odigies.jpg",
      options: { A: "ΑΘΗΝΑΣ", B: "ΠΑΣΟ", C: "ΑΡΧΕΛΑΟΥ", D: "ΕΠΑΘΛΟΥ" },
      correct: "C",
      explanationImageUrl: "eikones/odigieseks.jpg" // Προαιρετικό
    },

     {
      question: "[50%] Ποια από τις οδηγικές πινακίδες ΔΕΝ είναι λάθος; ", imageUrl: "eikones/pinakides.jpg",
      options: { A: "Α", B: "Β", C: "Γ", D: "Δ" },
      correct: "C",
      explanationImageUrl: "eikones/pinakideseks.jpg" // Προαιρετικό
    },

    {
       type: "text",
       question: "[50%] Πόσοι κύκλοι υπάρχουν στην φωτογραφία;",
       imageUrl: "eikones/kykloi.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["7", "Επτά", "Εφτά"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "7",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/kykloieks.jpg"
      
     },

    {
       type: "text",
       question: "[50%] Πόσα τριάρια μετράτε σε αυτό το κινητό τηλέφωνο;",
       imageUrl: "eikones/kinito.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["9", "Εννιά", "Εννέα"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "9",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/kinitoeks.jpg"
      
     },

    {
      question: "[50%] Είναι...ηλίου φαεινότερο ποια φωτογραφία δεν ταιριάζει με τις υπόλοιπες. Ποια είναι; ", imageUrl: "",
      options: {
          A: { type: "image", value: "eikones/elia.jpg"},
          B: { type: "image", value: "eikones/pasok.jpg"},
          C: { type: "image", value: "eikones/iliako.jpg"},
          D: { type: "image", value: "eikones/roloiiliako.jpg"}
      },
      correct: "A",
      explanationImageUrl: "eikones/ilioeks.jpg" // Προαιρετικό
    }
    
  ],
  "40%": [
    {
      question: "[40%] Ποια λέξη ΔΕΝ ταιριάζει με τις υπόλοιπες;",
      options: { A: "Μήλο", B: "Μπανάνα", C: "Καρότο", D: "Πορτοκάλι" }, correct: "C",
    },

    {
      question: "[40%] Οι παρακάτω τέσσερις συνάδελφοι ετοιμάζονται για μεσημεριανό διάλειμμα στη δουλειά. Τρείς από αυτούς έχουν φέρει φαγητό και σνακ από το σπίτι, ένας ή μια θα μείνει νηστικός. Ποιός/ποιά;",
      options: {
        A: { type: "image", value: "eikones/karakasis.jpg"},
        B: { type: "image", value: "eikones/nikolaou.jpg"},
        C: { type: "image", value: "eikones/ekatostari.jpg"},
        D: { type: "image", value: "eikones/mpelies.jpg"}
      },
      correct: "B",
      explanationImageUrl: "eikones/nikolaoueks.jpg" // Προαιρετικό
    },

    {
      question: "[40%] Αν <<Μια λεμονιά ανθίζει στην γειτονιά>> και <<Δυο πόρτες έχει η ζωή>>, ποιός τίτλος τραγουδιού ακολουθεί;", imageUrl: "",
      options: { A: "<<Δέκα παλικάρια>>", B: "<<Τρία παιδιά Βολιώτικα>>", C: "<<Πέντα χρόνια δικασμένος>>", D: "<<Εφτά νομά σ'ένα δωμά>>" }, correct: "B",
      explanation: "Είναι αριθμητική ακολουθία, μια λεμονιά, δυο πόρτες, κ.ο.κ" 
    },

    {
       type:"text",
       question: "[40%] Σύμφωνα με τη δημοσκόπηση, τα κόμματα στις εκλογές έλαβαν τα παρακάτω ποσοστά. Ποιο κόμμα έλαβε την 4η θέση;",
       imageUrl: "eikones/kommata.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Ελλάδα", "Η Ελλάδα", "Το Ελλάδα"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Ελλάδα",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/kommataeks.jpg"
      
     },

     {
       type:"text",
       question: "[40%]",
       imageUrl: "eikones/kafe.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["ΚΑΦΕ", "Καφέ", "Καφε"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "ΚΑΦΕ",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/kafeeks.jpg"
      
     },

    {
      question: "[40%] Ποια φιγούρα ταιριάζει να μπει στην θέση του ερωτηματικού για να συνεχιστεί σωστά η πορεία;", imageUrl: "eikones/figoures.jpg",
      options: {
        A: { type: "image", value: "eikones/A.jpg"},
        B: { type: "image", value: "eikones/B.jpg"},
        C: { type: "image", value: "eikones/C.jpg"},
        D: { type: "image", value: "eikones/D.jpg"}
      },
      correct: "B",
      explanationImageUrl: "eikones/figoureseks.jpg" // Προαιρετικό
    }
  ],
  "30%": [
      {
          question: "[30%] Ποια από τις εικόνες ταιριάζει να συνεχίσει την παραπάνω ακολουθία; ", 
          imageUrl: "https://lh3.googleusercontent.com/d/181H0HPnOHwX-MpWhZCPBaQaocXN7ItG-",
          options: {
              A: { type: "image", value: "eikones/screenshot-2026-10-10-114441.jpg" },
              B: { type: "image", value: "eikones/screenshot-2026-10-10-114458.jpg" },
              C: { type: "image", value: "eikones/screenshot-2026-10-10-114512.jpg" },
              D: { type: "image", value: "eikones/screenshot-2026-10-10-114531.jpg" }
          },
          correct: "A",
          explanation: "Η λέξη που αναγράφεται σε κάθε κουτί καθορίζει το χρώμα που είναι βαμμένο το επόμενο κουτί. Το χρώμα με το οποίο είναι γραμμένη η λέξη σε κάθε κουτί καθορίζει τη λέξη που αναγράφεται σε κάθε επόμενο κουτί."
      },

    {
      question: "[30%] Ποια λέξη αντικαθιστά το ερωτηματικό;",
      imageUrl:"eikones/leksik.jpg",
      options: { A: "ΚΟΚΚΙΝΟ", B: "ΜΠΛΕ", C: "ΜΑΥΡΟ", D: "ΠΡΑΣΙΝΟ"},
      correct: "D",
      explanation: "Η λέξη που αναγράφεται σε κάθε κουτί καθορίζει το χρώμα που είναι βαμμένο το επόμενο κουτί."
    },

    {
      question: "[30%] Η Αναστασία βγήκε στις 6:00π.μ το καλοκαίρι στο μπαλκόνη της και έκανε 10 λεπτά γυμναστική, ενώ συγχρόνος απολάμβανε την ανατολή του ήλιου. Μισό χρόνο αργότερα βγήκε την ίδια ώρα στο μπαλκόνι της...;",
      imageUrl:"eikones/anatoli.jpg",
      options: { A: "και απόλαυσε ξανά την ανατολή", B: "και περίμενε 10 λεπτά να δει την ανατολή", C: "αλλά είχε ήδη ανατείλει ο ήλιος", D: "αλλά ήταν σκοτάδι"},
      correct: "D",
      explanation: "Ο ήλιος δεν ανατέλλει την ίδια ώρα τον χειμώνα και το καλοκαίρι. Η ανατολή του ήλιου τον χειμώνα γίνεται πολύ αργότερα"
    },

    {
       type: "text",
       question: " [30%] Διαβάστε προσεκτικά την παρακάτω πρόταση.",
       imageUrl: "eikones/lathos.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["θα ποιο"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "θα ποιο",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/lathoseks.jpg"
      
     },

    {
       type: "text",
       question: " [30%] Ποιος από την ομάδα των πέντε φίλων που αγαπάει τα χρώματα δεν ακολουθεί την παρέα;",
       imageUrl: "eikones/xrwmata.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Θανάσης Μ", "Θανάσης Μ.", "Ο Θανάσης Μ", "Ο Θανάσης Μ."],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Θανάσης Μ.",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/xrwmataeks.jpg"
      
     },


    {
      question: "[30%] Ποια από τις λέξεις δεν ακολουθεί τον κανόνα της σειράς;",
      imageUrl:"eikones/lekseis.jpg",
      options: { A: "ΑΒΓΟ", B: "ΓΔΕΡΝΩ", C: "ΕΖΗΣΑ", D: "ΙΚΕΣΙΑ"},
      correct: "D",
      explanationImageUrl: "eikones/lekseiseks"
    }

  ],
  "20%": [
      {
          question:"[20%] Ο Μάριος είναι ναυτικός και γύρισε με καράβι από τον Καναδά. Ταξίδεψε έπειτα με λεωφορείο στη Λεπτοκαρυά και μετά με τρένο μέχρι τα Τρίκαλα. Όταν φτάσει στην Αθήνα, σύμφωνα με την λογική των διαδρομών που έκανε, σε ποια περιοχή θα πάει με το ταξί;", imageUrl: "",
          options: { A: "Ταύρο", B: "Γαλάτσι", C: "Φάληρο", D: "Κουκάκι" },
          correct: "A",
          explanation: "Σε κάθε ζεύγος μέσο μεταφοράς-περιοχή, τα δύο πρώτα γράμματα του μέσου μεταφοράς είναι ίδια με τα δύο πρώτα γράμματα της περιοχής.",
          explanationImageUrl: "https://lh3.googleusercontent.com/d/15YdexKnc0R6X_PE3EQCQTwVbROa8Zt_z" // Προαιρετικό
      },

    {
      question: "[20%] Ποιος αριθμός αντικαθιστά το ερωτηματικό στην παρακάτω εικόνα;",
      imageUrl:"eikones/erotimatiko.jpg",
      options: { A: "9", B: "11", C: "12", D: "13"},
      correct: "C",
      explanation: "Ο αριθμός στα αριστερά αντιπροσωπεύει το συνολικό πλήθος των γραμμών που περιέχονται στον αριθμό στα αριστερά. Καθώς προχωράμε προς τα κάτω στη λίστα, έχουν προστεθεί περισσότερες γραμμές στα ψηφία «1» και «7»."
    },

    {
       type: "text",
       question: "[20%] Ποιο ζώο προκύπτει στην εικόνα;",
       imageUrl: "eikones/zoo.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Καμηλοπάρδαλη", "Η Καμηλοπάρδαλη", "Μια Καμηλοπαρδαλη"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Καμηλοπάρδαλη"                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η
      
     },

    {
       type: "text",
       question: "[20%] Αν ξεκινήσουμε από το μηδέν, ποιος είναι ο πρώτος αριθμός που το πλήθος των γραμμάτων του είναι ίδιο με το όνομα του;",
       answers: ["5", "Το 5", "Πέντε", "Το πέντε"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Το Πέντε", // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η
       explanationImageUrl: "eikones/plithosgrammatoneks.jpg"
      
     },

    {
      question: "[20%] Η φιγούρα ξεκινάει από το τετράγωνο με τον αριθμό 1, κινείται κάθε φορά προς την κατεύθυνση που δείχνει, σε ποιον αριθμό τετραγώνου καταλήγει;",
      imageUrl: "eikones/figoura.jpg",
      options: { A: "19", B: "20", C: "18", D: "22"},
      correct: "A",
    },

    {
       type: "text",
       question: "[20%] την σημειωμένη διαδρομή του αυτοκινήτου, πόσες δεξιές στροφές υπάρχουν;",
       imageUrl: "eikones/strofes.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["9", "Εννιά", "Εννέα"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "9",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/strofeseks.jpg"
      
     }

  ],
  "10%": [
      { question: "[10%] Αν ακολουθήσεις με την σειρά τα γράμματα της λέξης ΜΠΑΜΠΟΥΙΝΟΣ ποιος αριθμός σχηματίζεται;", imageUrl: "https://lh3.googleusercontent.com/d/1htpDl83icPpqgjpc3U849PkkG3NbQn86",
          options: { A: "6", B: "3", C: "9", D: "5" },
          correct: "D",
          explanationImageUrl:"eikones/screenshot-2026-10-10-132953.jpg"
      },

      {
        question:"[10%] Πόσα τρίγωνα υπάρχουν στην εικόνα", imageUrl: "eikones/tourta.jpg",
        options: { A: "ΚΑΝΕΝΑ", B: "ΟΚΤΩ", C: "ΕΠΤΑ", D: "ΤΕΣΣΕΡΑ"},
        correct: "A",
        explanation: "Κανένα από τα σχήματα δεν είναι τρίγωνο"
      },
    
    {
       type: "text",
       question: "[10%] Τα κομμάτια ντόμινο είναι απλωμένα, όχι όμως με τυχαία σειρά. Ποιο 2 αριθμοί αντιστοιχούν στο ντόμινο με τα ερωτηματικά;",
       imageUrl: "eikones/ntomino.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["6,5", "65", "6 5", "6.5", "έξι πέντε", "εξι και πεντε"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "6,5",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/ntominoeks.jpg"
      
     },

    
    {
       type: "text",
       imageUrl: "eikones/mines.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Ε", "Το Ε", "Έψιλον", "Το έψιλον"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Ε",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/mineseks.jpg"
      
     },

     {
       type: "text",
       question:"[10%] Η Ιουλία έχει βρει έναν τρόπο κρυπτογράφησης, για να αποθηκεύει τους διάφορους κωδικούς της. Ποιος τετραψήφιος κωδικός προκύπτει από την παρακάτω εικόνα;",
       imageUrl: "eikones/ioulia.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["1362", "Το 1362", "Το ένα τρία έξι δύο", "1, 3, 6, 2", "Το ένα, τρία, έξι, δύο"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "1362",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/iouliaeks.jpg"
      
     },

     {
        question:"[10%] Ο Μανώλης κρύβει τα μετρητά μέσα στο σπίτι. Ο κωδικός που έφτιαξε βασίζεται στους αγαπημένους του διασήμους και του θυμίζει που έχει τα μετρητά. Σε ποιο σημείο;", imageUrl: "eikones/kodikosman.jpg",
        options: { A: "ΣΠΙΤΙ", B: "ΚΑΖΑΝΑΚΙ", C: "ΚΑΤΣΑΡΟΛΑ", D: "ΣΤΡΩΜΑ"},
        correct: "B",
        explanationImageUrl: "eikones/kodikosmaneks.jpg"
      }
  ],
  "5%": [
    { question: "[5%] Ποιο είναι το επόμενο γράμμα στη σειρά: Δ, Τ, Τ, Π, Ε, Ε, ...;", imageUrl: "", options: { A: "Σ", B: "Κ", C: "Ο", D: "Ε" }, correct: "C" },

    {
      question:"[5%] Ο σταυρός πρωταγωνιστεί σε σημαίες πολλών χωρών σε όλο τον κόσμο. Η Γεωργία, η Σουηδία, η Ελβετία και η Ελλάδα είναι μεταξύ αυτών των χωρών. Πόσοι σταυροί υπάρχουν στην εικόνα;", imageUrl: "eikones/simaies.jpg",
        options: { A: "6", B: "7", C: "8", D: "9"},
        correct: "D",
        explanationImageUrl: "eikones/simaieseks.jpg"
    },

    {
       type: "text",
       question: "[5%] Αν η Πορτογαλία είναι 1 και η Τσεχία 4, ποιός αριθμός αντιστοιχεί στην Ελλάδα;",
       imageUrl: "eikones/xwres.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["4", "τέσσερα", "Το 4", "Το τέσσερα"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "4",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanation: "Ο αριθμός κάθε χώρας υποδεικνύει με πόσες χώρες συνορεύει από στεριά",
       explanationImageUrl: "eikones/xwreseks.jpg"
      
     },

    {
       type: "text",
       question: "[5%] Ο κωδικός για τον υπολογιστή είναι ένας τριψήφιος αριθμός. Κλειδαριά-Γρανάζι-Χάρτης είναι οι λέξεις που βοηθούν στην αποκάλυψη του κωδικού σύμφωνα με την παρακάτω εικόνα",
       imageUrl: "eikones/code.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["231", "2,3,1", "2 3 1", "Το δυο, τρια, ένα", "Το 231"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "231",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanation: "Ο αριθμός προκύπτει από την ποσότητα των εικόνων που υπάρχουν στην φωτογραφία, 2 κλειδαριές, 3 γρανάζια και 1 χάρτης",
       explanationImageUrl: "eikones/code.jpg"
      
     },

    {
       type: "text",
       question: "[5%] Το πεντάγωνο στην μπάλα ποδοσφαίρου της φωτογραφίας, με πόσα άλλα πεντάγωνα συνορέυει; ",
       imageUrl: "eikones/mpala.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["0", "Με κανένα", "Κανένα", "Με μηδέν", "Με 0"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "0",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
     },


    {
      question:"[5%]  Πόσα τετράγωνα υπάρχουν στην εικόνα;", imageUrl: "eikones/squares.jpg",
        options: { A: "34", B: "46", C: "52", D: "58"},
        correct: "B",
        explanation: "Υπάρχουν 16 τετράγωνα μήκους 0,5 - 16 μήκους 1 - 9 μήκους 2 - 4 μήκους 3 - 1 μήκους 4"
    }

    
    
  ],
  "1%": [
      {
          question: "[1%] Ποια ημερομηνία του αιώνα που διανύουμε κρύβεται στους παρακάτω αριθμούς;", imageUrl: "https://lh3.googleusercontent.com/d/1Jb1NENnidiNVZ2viY3vcY2TTMq12oM2D",
          options: { A: "2-2-22", B: "2-5-22", C: "2-2-25", D: "5-2-22" },
          correct: "D",
          explanation: "5-2-22. Μόνο με αυτή την λογική προκύπτει ημερομηνία του αιώνα που διανύουμε, δηλαδή 5 δυάρια και 20 εικοσιδυάρια, δηλαδή 5 2 και 20 22 άρα 5-2-22",
          explanationImageUrl: "https://lh3.googleusercontent.com/d/14NVCq_dzFj5WPGeJL6lL-0ao727DaJ20" // Προαιρετικό
      },

      {
        question: "[1%] Οι έξι αριθμοί είναι στην γραμμή εκκίνησης. Ποιοι είναι οι δύο επόμενοι αριθμοί που αντικαθιστούν τα ερωτηματικά; ", imageUrl: "eikones/1arithmoi.jpg",
        options: { A: "31 42", B: "21 22", C: "26 28", D: "37 32"},
        correct: "B",
        explanation: "21 22. Όλοι οι αριθμοί ξεκινουν από το γράμμα Ε και είναι σε αύξουσα σειρά",
        explanationImageUrl: "eikones/1aritmoieks.jpg" // Προαιρετικό
      },

    {
       type: "text",
       question: "[1%] Μοιάζουν τυχαίοι, αλλά δεν είναι! Με ποια λογική έχουν μπει οι αριθμοί στο ρολόι; ",
       imageUrl: "eikones/roloi.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Αλφαβητική σειρά", "Με αλφαβητική σειρά", "Αλφαβητικά", "Είναι αλφαβητικά"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Αλφαβητική σειρά",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/roloieks.jpg"
      
     },

    {
       type: "text",
       question: "[1%] Ποια μέρα σχηματίζουν οι παρακάτω ημερομηνίες; ",
       imageUrl: "eikones/mera.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Αύριο", "Το αύριο", "Αυριο", "Είναι αλφαβητικά"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "Αύριο",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/meraeks.jpg",
       explanation: "Ο αριθμός καθορίζει τη σειρά του γράμματος που πρέπει να ξεχωρίσει σε κάθε μήνα. Π.χ 2 Μαρτίου=Το δεύτερο γράμμα της λέξης Μαρτίου=α",
    },
      

    {
       type: "text",
       question: "[1%] ",
       imageUrl: "eikones/zevgari.jpg",                       // προαιρετικό, όπως και στις άλλες
       answers: ["Χέρια", "Τα χέρια"],       // ΟΛΕΣ οι απαντήσεις που θεωρούμε σωστές
       display: "ΧΕΡΙΑ",                   // προαιρετικό: τι δείχνει η τηλεόραση ως σωστό (αλλιώς η 1η)
       explanationImageUrl: "eikones/zevgarieks.jpg"
      
     },

    

      {
        question: "[1%] Ποιος είναι ο πενταψήφιος κωδικός που έχει σημειώσει κωδικοποιημένα ο Άγγελος ως υπενθύμηση, για να ανοίγει τον υπολογιστή του; ", imageUrl: "eikones/kodikosagg.jpg",
        options: { A: "33322", B: "74642", C: "41944", D: "41725"},
        correct: "D",
        explanationImageUrl: "eikones/kodikosaggeks.jpg" // Προαιρετικό
      }
    
  ]
};

// Ο παίκτης που στέλνει την εντολή είναι ο διαχειριστής (host) του δωματίου;
// Έλεγχος ερωτήσεων κατά την εκκίνηση: ΜΟΝΟ προειδοποιεί στο log του Render, δεν σταματά τίποτα
function validateQuestions() {
  for (const lvl in questionsByLevel) {
    (questionsByLevel[lvl] || []).forEach((q, i) => {
      const where = `[${lvl} #${i + 1}] `;
      if (isTextQuestion(q)) {
        if (!Array.isArray(q.answers) || q.answers.filter(a => normalizeAnswer(a)).length === 0) {
          console.warn(where + 'ερώτηση πληκτρολόγησης χωρίς "answers"');
        }
      } else {
        const keys = Object.keys(q.options || {}).join('');
        if (keys !== 'ABCD') console.warn(where + 'τα κλειδιά των επιλογών είναι "' + keys + '" αντί για ABCD (προσοχή σε ελληνικά γράμματα!)');
        else if (!['A', 'B', 'C', 'D'].includes(q.correct)) console.warn(where + 'το correct δεν είναι A, B, C ή D');
      }
    });
  }
}
validateQuestions();

function isHost(room, socket) {
  return !!(room && room.players[socket.id] && room.players[socket.id].isHost);
}

// Κλείνει ένα δωμάτιο: ειδοποιεί όλους (τα κινητά πετάγονται στη φόρμα εισόδου)
// και το σβήνει από τη μνήμη.
function closeRoom(roomId) {
  const room = rooms[roomId];
  if (!room) return;
  clearInterval(room.timer);
  clearTimeout(room.autoAdvanceTimer);
  clearTimeout(room.tvGraceTimer);
  io.to(roomId).emit('room-closed');
  io.in(roomId).socketsLeave(roomId);
  delete rooms[roomId];
}

// Στέλνει στην τηλεόραση την τρέχουσα κατάσταση του δωματίου
function sendTvState(socket, roomId) {
  const room = rooms[roomId];
  socket.emit('room-created', roomId);
  socket.emit('update-players', { playersList: Object.values(room.players) });

  // Αν τρέχει ερώτηση, η τηλεόραση την ξαναδείχνει
  if (room.acceptingAnswers && room.lastQuestion) {
    socket.emit('show-question', room.lastQuestion);
    socket.emit('timer-update', room.timeLeft);
    if (room.isPaused) socket.emit('game-paused');
  }
}

// Πόσο περιμένουμε μια τηλεόραση που αποσυνδέθηκε πριν κλείσουμε το δωμάτιο (ms)
const TV_GRACE_MS = 60000;

io.on('connection', (socket) => {
  // Η τηλεόραση στέλνει ένα μόνιμο αναγνωριστικό (tvToken). Αν η ίδια τηλεόραση
  // είχε ήδη δωμάτιο (π.χ. έκανε refresh), το παλιό κλείνει και τα κινητά του
  // πετάγονται στη φόρμα εισόδου. Η τηλεόραση παίρνει ΝΕΟ κωδικό.
  socket.on('create-room', (tvToken) => {
    if (tvToken) {
      for (const id of Object.keys(rooms)) {
        if (rooms[id].tvToken === tvToken) closeRoom(id);
      }
    }

    let roomId;
    do {
      roomId = Math.floor(1000 + Math.random() * 9000).toString();
    } while (rooms[roomId]);

    rooms[roomId] = {
      tvToken: tvToken || null,
      tvSocket: socket.id,
      tvGraceTimer: null,
      hostSocket: socket.id,
      players: {}, 
      currentQuestionIndex: -1,
      timer: null,
      autoAdvanceTimer: null,
      timeLeft: QUESTION_SECONDS,
      isPaused: false,
      acceptingAnswers: false,
      lastQuestion: null,
      answersState: {},
      selectedQuestions: [],
      usedQuestionsMap: {}
    };
    
    levelsOrder.forEach(lvl => {
      rooms[roomId].usedQuestionsMap[lvl] = [];
    });

    socket.data.tvRoom = roomId;
    socket.join(roomId);
    socket.emit('room-created', roomId);
  });

  // Η τηλεόραση έχασε στιγμιαία τη σύνδεση (ΟΧΙ refresh) και ξαναγυρίζει στο ίδιο δωμάτιο
  socket.on('tv-reconnect', ({ roomId, tvToken } = {}) => {
    const room = rooms[roomId];
    if (!room || !tvToken || room.tvToken !== tvToken) {
      socket.emit('room-gone');
      return;
    }
    clearTimeout(room.tvGraceTimer);
    room.tvSocket = socket.id;
    socket.data.tvRoom = roomId;
    socket.join(roomId);
    sendTvState(socket, roomId);
  });

  // Αν χαθεί η τηλεόραση και δεν γυρίσει μέσα στο όριο, το δωμάτιο κλείνει
  socket.on('disconnect', () => {
    const roomId = socket.data.tvRoom;
    const room = rooms[roomId];
    if (room && room.tvSocket === socket.id) {
      clearTimeout(room.tvGraceTimer);
      room.tvGraceTimer = setTimeout(() => closeRoom(roomId), TV_GRACE_MS);
    }
  });

  socket.on('join-room', ({ roomId, playerName }) => {
    if (rooms[roomId]) {
      socket.join(roomId);
      const room = rooms[roomId];

      let existingSocketId = null;
      for (let sId in room.players) {
        if (room.players[sId].name === playerName) {
          existingSocketId = sId;
          break;
        }
      }

      if (existingSocketId) {
        room.players[socket.id] = room.players[existingSocketId];
        if (existingSocketId !== socket.id) {
          delete room.players[existingSocketId];
          // Μεταφορά της απάντησης που ίσως είχε ήδη δώσει, ώστε να μην απαντήσει ξανά
          if (room.answersState[existingSocketId]) {
            room.answersState[socket.id] = room.answersState[existingSocketId];
            delete room.answersState[existingSocketId];
          }
        }
        if (room.hostSocket === existingSocketId) {
          room.hostSocket = socket.id;
          room.players[socket.id].isHost = true;
        }
      } else {
        const isHostPlayer = Object.keys(room.players).length === 0;
        room.players[socket.id] = { name: playerName, score: 0, isHost: isHostPlayer };
        if (isHostPlayer) room.hostSocket = socket.id;
      }

      io.to(roomId).emit('update-players', { playersList: Object.values(room.players) });
      socket.emit('joined-successfully', { roomId, playerName, isHost: room.players[socket.id].isHost });

      // Ενημέρωση του κινητού για την τρέχουσα κατάσταση (χρήσιμο σε επανασύνδεση)
      socket.emit('sync-state', {
        questionActive: !!room.acceptingAnswers,
        paused: !!room.isPaused,
        answered: !!room.answersState[socket.id],
        questionType: room.lastQuestion ? room.lastQuestion.type : 'choice'
      });
    } else {
      socket.emit('error-message', 'Το δωμάτιο δεν βρέθηκε!');
    }
  });

  socket.on('start-game', (roomId) => {
    const room = rooms[roomId];
    if (!isHost(room, socket)) return;

    // Αν το παιχνίδι ήδη τρέχει, αγνοούμε (π.χ. διπλό πάτημα)
    if (room.currentQuestionIndex >= 0 && room.currentQuestionIndex < room.selectedQuestions.length) return;

    for (let id in room.players) room.players[id].score = 0;
    room.selectedQuestions = [];

    levelsOrder.forEach(lvl => {
      const qList = questionsByLevel[lvl] || [];
      if (qList.length === 0) return;

      let usedIndices = room.usedQuestionsMap[lvl] || [];
      let availableIndices = qList.map((_, idx) => idx).filter(idx => !usedIndices.includes(idx));

      if (availableIndices.length === 0) {
        room.usedQuestionsMap[lvl] = [];
        availableIndices = qList.map((_, idx) => idx);
      }

      const randomIdx = availableIndices[Math.floor(Math.random() * availableIndices.length)];
      room.usedQuestionsMap[lvl].push(randomIdx);

      const qObj = qList[randomIdx];
      qObj.levelName = lvl;
      qObj.points = pointsPerLevel[lvl] || 100;
      room.selectedQuestions.push(qObj);
    });

    room.currentQuestionIndex = -1;
    loadNextQuestion(roomId);
  });

  function loadNextQuestion(roomId) {
    const room = rooms[roomId];
    if (!room) return;

    clearInterval(room.timer);
    clearTimeout(room.autoAdvanceTimer);
    room.isPaused = false;
    room.acceptingAnswers = false;

    room.currentQuestionIndex++;
    if (room.currentQuestionIndex < room.selectedQuestions.length) {
      const q = room.selectedQuestions[room.currentQuestionIndex];
      room.answersState = {};

      const payload = {
        questionNum: room.currentQuestionIndex + 1,
        total: room.selectedQuestions.length,
        levelName: q.levelName,
        points: q.points,
        question: q.question,
        imageUrl: q.imageUrl,
        type: isTextQuestion(q) ? 'text' : 'choice',
        options: isTextQuestion(q) ? {} : q.options,
        duration: questionSeconds(q)
      };
      room.lastQuestion = payload;
      room.timeLeft = payload.duration;
      room.acceptingAnswers = true;

      io.to(roomId).emit('show-question', payload);

      room.timer = setInterval(() => {
        if (room.isPaused) return; // Αν είναι σε παύση, ο χρόνος δεν μετράει

        room.timeLeft--;
        io.to(roomId).emit('timer-update', room.timeLeft);

        const totalPlayers = Object.keys(room.players).length;
        const answeredCount = Object.keys(room.answersState).length;

        if (room.timeLeft <= 0 || (totalPlayers > 0 && answeredCount >= totalPlayers)) {
          clearInterval(room.timer);
          room.acceptingAnswers = false; // Από εδώ και πέρα δεν δεχόμαστε άλλες απαντήσεις
          
          io.to(roomId).emit('reveal-answer', {
              type: payload.type,
              correct: q.correct,
              correctText: isTextQuestion(q) ? String(q.display || (q.answers && q.answers[0]) || '') : '',
              playersList: Object.values(room.players),
              answersState: room.answersState
          });

          room.autoAdvanceTimer = setTimeout(() => {
              if (q.explanation || q.explanationImageUrl) {
                  io.to(roomId).emit('show-explanation', {
                      explanation: q.explanation || "Η σωστή απάντηση αποκαλύφθηκε!",
                      explanationImageUrl: q.explanationImageUrl || ""
                  });
                  room.autoAdvanceTimer = setTimeout(() => {
                      loadNextQuestion(roomId);
                  }, 10000);
              } else {
                  // Αν δεν υπάρχει εξήγηση, πάμε κατευθείαν στην επόμενη ερώτηση
                  loadNextQuestion(roomId);
              }
          }, 5000); // 5 δευτερόλεπτα για τα avatars/αποκάλυψη
          }
      }, 1000);

      } else {
          io.to(roomId).emit('game-over', { playersList: Object.values(room.players) });
      }
  }
    

  socket.on('pause-game', (roomId) => {
    const room = rooms[roomId];
    // Μόνο ο host, και μόνο όσο τρέχει ερώτηση (όχι στην αποκάλυψη/εξήγηση)
    if (!isHost(room, socket) || !room.acceptingAnswers) return;
    room.isPaused = true;
    io.to(roomId).emit('game-paused');
  });

  socket.on('resume-game', (roomId) => {
    const room = rooms[roomId];
    if (!isHost(room, socket) || !room.isPaused) return;
    room.isPaused = false;
    io.to(roomId).emit('game-resumed');
  });

  socket.on('terminate-game', (roomId) => {
    const room = rooms[roomId];
    if (!isHost(room, socket)) return;
    clearInterval(room.timer);
    clearTimeout(room.autoAdvanceTimer);
    room.currentQuestionIndex = -1;
    room.isPaused = false;
    room.acceptingAnswers = false;
    for (let id in room.players) room.players[id].score = 0;
    io.to(roomId).emit('game-terminated', { playersList: Object.values(room.players) });
  });

  socket.on('submit-answer', ({ roomId, answer }) => {
    const room = rooms[roomId];
    // Απορρίπτεται αν: δεν υπάρχει δωμάτιο, είναι σε παύση, ή η ερώτηση έχει ήδη κλείσει
    if (!room || room.isPaused || !room.acceptingAnswers) return;

    const qIndex = room.currentQuestionIndex;
    const currentQ = room.selectedQuestions[qIndex];
    const player = room.players[socket.id];
    if (!currentQ || !player) return;

    let isCorrect;
    if (isTextQuestion(currentQ)) {
      if (typeof answer !== 'string') return;
      answer = answer.trim().slice(0, 60);
      if (!answer) return;
      const given = normalizeAnswer(answer);
      isCorrect = !!given && (currentQ.answers || []).some(a => normalizeAnswer(a) === given);
    } else {
      if (!['A', 'B', 'C', 'D'].includes(answer)) return;
      isCorrect = (answer === currentQ.correct);
    }

    if (!room.answersState[socket.id]) {
      if (isCorrect) player.score += currentQ.points;

      room.answersState[socket.id] = {
        name: player.name,
        initial: player.name.charAt(0).toUpperCase(),
        answer: answer,
        isCorrect: isCorrect
      };

      socket.emit('answer-locked');
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
