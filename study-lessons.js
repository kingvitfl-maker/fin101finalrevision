// FIN101 Study Mode Deep Lessons — Modeled 1:1 after ChatGPT Study Mode pedagogy
// 100% English-first (all Arabic help cleanly wrapped in .c-ar so Arabic Help toggle works everywhere)
window.FIN101_STUDY_LESSONS = {
  ch1: {
    subtitle: "Complete Chapter Walkthrough • Lectures 1 & 2 (Economic Problem, Opportunity Cost & PPC)",
    intuitionEn: "Imagine you have <strong>$100</strong> in your pocket, and you want to buy a textbook ($80), a nice dinner ($70), and a game ($60). Your money is <strong>limited</strong>, but your wants are <strong>greater than your resources</strong>. That exact gap is <strong>Scarcity</strong> — it forces you to make a <strong>Choice</strong>, and the single best option you give up is your <strong>Opportunity Cost</strong>.",
    intuitionAr: "تخيل إن معاك 100 جنيه، وعاوز تشتري كتاب بـ 80 جنيه، وجبة بـ 70 جنيه، ولعبة بـ 60 جنيه. فلوسك محدودة لكن رغباتك أكبر من الموارد المتاحة. ده بالظبط مفهوم Scarcity (الندرة) — بيجبرك تختار (Choice)، وأفضل بديل واحد ضحّيت بيه هو Opportunity Cost.",
    parts: [
      {
        num: "PART 1",
        title: "Market Economy & The 4 Core Concepts",
        items: [
          {
            head: "Market Economy & Market Failure",
            def: "A <strong>market economy</strong> is self-organizing: individuals and firms make independent decisions guided by <strong>self-interest</strong> and market prices. When the market fails to achieve the best outcome, it is called <strong>Market Failure</strong>, where <strong>Government Intervention</strong> may step in.",
            ar: "اقتصاد السوق بينظّم نفسه بنفسه من خلال قرارات الأفراد والشركات والأسعار. ولما السوق يفشل في تحقيق أفضل نتيجة (Market Failure)، ممكن الحكومة تتدخل لتصحيح المشكلة."
          },
          {
            head: "The Fundamental Chain: Scarcity → Choice → Opportunity Cost",
            def: "<strong>Scarcity:</strong> Inability to satisfy unlimited human wants because resources are limited (faced by rich and poor nations alike — scarcity does NOT mean poverty!).<br><strong>Choice &amp; Incentives:</strong> Scarcity forces choices, and choices depend on incentives (rewards/costs).<br><strong>Opportunity Cost:</strong> The value of the <strong>single highest-valued (next-best) alternative</strong> given up when making a choice.",
            ar: "الندرة مش معناها الفقر؛ هي موجودة حتى في أغنى الدول. الندرة تفرض الاختيار، والاختيار يعتمد على الحوافز (Incentives)، وتكلفة الفرصة البديلة هي قيمة أفضل بديل واحد فقط ضحّيت بيه (وليس كل البدائل).",
            ex: "<strong>Example:</strong> You can either study or work a shift paying $50. If you choose to study, your opportunity cost is the $50 you gave up. If an economy can produce 2X or 5Y, choosing 2X costs 5Y → <strong>OC of 1X = 5Y ÷ 2X = 2.5Y</strong>."
          }
        ],
        graph: "scarcity_chain"
      },
      {
        num: "PART 2",
        title: "Resources (Factors of Production), Factor Incomes & Output",
        items: [
          {
            head: "Four Factors of Production & Their Incomes",
            def: "• <strong>Land (Natural Resources):</strong> All gifts of nature (land, forests, minerals, rain, wind) → earns <strong>Rent</strong>.<br>• <strong>Labour (Human Resources):</strong> Mental &amp; physical human effort → earns <strong>Wages</strong>.<br>• <strong>Capital:</strong> Man-made aids to production (tools, machinery, factories — NOT money!) → earns <strong>Interest</strong>.<br>• <strong>Entrepreneurship:</strong> Risk-takers who innovate and organize production → earns <strong>Profit</strong>.",
            ar: "احفظ الأربعة بالترتيب مع دخل كل واحد: الأرض ← الريع (Rent)، العمل ← الأجور (Wages)، رأس المال العيني (الآلات والمصانع مش الفلوس!) ← الفائدة (Interest)، المنظم ← الربح (Profit)."
          },
          {
            head: "Goods vs. Services & The 3 Basic Economic Questions",
            def: "• <strong>Goods:</strong> Tangible, physical items (cars, shoes, books).<br>• <strong>Services:</strong> Intangible activities (education, healthcare, transportation).<br>• <strong>3 Economic Questions:</strong> (1) <em>What and how much</em> to produce? (2) <em>How</em> to produce? (3) <em>For whom</em> to produce?",
            ar: "السلع (Goods) ملموسة، والخدمات (Services) غير ملموسة. وأي اقتصاد في العالم لازم يجاوب على 3 أسئلة: ماذا وكم ننتج؟ كيف ننتج؟ ولمن ننتج؟"
          }
        ]
      },
      {
        num: "PART 3",
        title: "Microeconomics vs. Macroeconomics",
        items: [
          {
            head: "Scope & Exam Shortcut",
            def: "• <strong>Microeconomics:</strong> Studies choices of individual households, firms, single markets, and product prices (e.g., oil prices affecting car production, wages of steel workers, e-book demand).<br>• <strong>Macroeconomics:</strong> Studies the performance of national and global economies (e.g., <strong>Inflation, National Unemployment, GDP, National Income, Economic Growth</strong>).",
            ar: "قاعدة الامتحان: لو السؤال بيتكلم عن سوق واحد أو شركة أو مستهلك أو سعر منتج محدد ← Microeconomics. لو بيتكلم عن الاقتصاد القومي ككل أو التضخم أو البطالة أو GDP ← Macroeconomics.",
            ex: "<strong>Exam Rule:</strong> Individual market / firm / price of wood → <strong>Micro</strong> | National inflation / unemployment / GDP → <strong>Macro</strong>."
          }
        ]
      },
      {
        num: "PART 4",
        title: "Production Possibility Curve (PPC / PPF) & Economic Growth",
        items: [
          {
            head: "Definition, Assumptions & Increasing Opportunity Cost",
            def: "<strong>PPC:</strong> Shows the maximum combinations of <strong>two goods</strong> an economy can produce when all resources are used fully and efficiently.<br><strong>3 Assumptions:</strong> (1) Fixed resources, (2) Fixed technology, (3) Only two goods produced.<br><strong>Numerical Lecture Table (Food X vs. Machines Y):</strong><br>A(0, 150) → B(10, 140) [−10] → C(20, 120) [−20] → D(30, 90) [−30] → E(40, 50) [−40] → F(50, 0) [−50].<br>Because each extra 10 units of Food requires giving up <em>more</em> Machines (10, 20, 30, 40, 50), the PPC is <strong>concave (bowed-out)</strong> = <strong>Increasing Opportunity Cost</strong>.",
            ar: "لاحظ في الجدول إن كل ما نزود إنتاج الأكل بـ 10 وحدات، بنضحي بكمية أكبر من الماكينات (10 ثم 20 ثم 30 ثم 40 ثم 50) — وده السبب إن منحنى الـ PPC مقعّر (Bowed-out) وبيوضح تزايد تكلفة الفرصة البديلة.",
            ex: "<strong>Slope of PPC:</strong> Negative slope reflects trade-off (to get more X, you must give up Y). <strong>OC of 1 unit of X = ΔY Given Up ÷ ΔX Gained</strong>."
          },
          {
            head: "Points on the PPC & Shifts (Economic Growth)",
            def: "• <strong>On the PPC:</strong> Attainable &amp; Efficient (full employment).<br>• <strong>Inside the PPC:</strong> Attainable but Inefficient (unemployed or underused resources).<br>• <strong>Outside the PPC:</strong> Unattainable with current resources &amp; tech (represents Scarcity).<br>• <strong>Economic Growth:</strong> Additional resources or improved technology shifts the entire PPC <strong>outward</strong> (war/COVID shifts it <strong>inward</strong>; tech in 1 good causes a <strong>rotation</strong>).",
            ar: "على الخط = ممكن وكفء | جوه الخط = ممكن لكن غير كفء (بطالة) | بره الخط = غير ممكن حالياً (ندرة) ويصبح ممكناً فقط بالنمو الاقتصادي اللي بينقل الـ PPC للخارج."
          }
        ],
        graph: "ppc_points",
        graph2: "ppc_growth"
      }
    ],
    exercises: [
      { q: "If an economy can produce 15 units of A or 30 units of B, what is the opportunity cost of 1 unit of A?", a: "OC of 1A = 30B ÷ 15A = <strong>2 units of B</strong>." },
      { q: "A point inside the PPC indicates what about the economy?", a: "<strong>Attainable (feasible) but inefficient</strong> — resources are unemployed or misallocated." },
      { q: "Which factor of production receives Interest, and which receives Profit?", a: "<strong>Capital → Interest</strong> | <strong>Entrepreneurship → Profit</strong>." }
    ],
    revisionRows: [
      ["Scarcity", "Limited resources vs. unlimited wants (universal, not poverty)"],
      ["Opportunity Cost", "Value of the single highest-valued (next-best) alternative given up"],
      ["Factor Incomes", "Land → Rent | Labour → Wages | Capital → Interest | Entrepreneurship → Profit"],
      ["Micro vs. Macro", "Micro = single market/firm/price | Macro = GDP, inflation, national unemployment"],
      ["Concave PPC", "Increasing opportunity cost; negative slope = trade-off"],
      ["Economic Growth", "More resources or better technology → Outward shift of PPC"]
    ],
    mcqs: [
      {
        q: "Q1. The opportunity cost of a decision is:",
        opts: ["A) All alternatives available", "B) The money price only", "C) The next-best alternative given up", "D) Total resources available"],
        ans: 2,
        fbEn: "Correct: Opportunity cost is strictly the single highest-valued (next-best) alternative you give up.",
        fbAr: "الإجابة C: تكلفة الفرصة البديلة هي قيمة أفضل بديل واحد فقط ضحّيت بيه."
      },
      {
        q: "Q2. Which of the following is a Microeconomics topic?",
        opts: ["A) National inflation rate", "B) National unemployment rate", "C) How the price of wood affects the supply of buildings", "D) Gross Domestic Product (GDP)"],
        ans: 2,
        fbEn: "Correct: The price of wood and supply of buildings is an individual market question → Microeconomics.",
        fbAr: "الإجابة C: سعر الخشب وعرض المباني يخص سوق سلعة محددة ← اقتصاد جزئي (Microeconomics)."
      },
      {
        q: "Q3. A bowed-out (concave) PPC illustrates:",
        opts: ["A) Constant opportunity cost", "B) Increasing opportunity cost", "C) Zero scarcity", "D) Decreasing resources"],
        ans: 1,
        fbEn: "Correct: As you produce more of one good, you give up larger and larger amounts of the other → Increasing Opportunity Cost.",
        fbAr: "الإجابة B: تقعّر المنحنى معناه تزايد تكلفة الفرصة البديلة مع كل وحدة إضافية."
      }
    ]
  },

  ch2: {
    subtitle: "Complete Chapter Walkthrough • Lectures 3 & 4 (Demand Theory, Supply Theory & Shifters)",
    intuitionEn: "Suppose the price of coffee jumps from $4 to $6. You buy fewer cups — that is a <strong>movement along</strong> the same Demand curve (<strong>ΔQd</strong>). Now suppose your salary doubles or tea becomes super expensive: you want more coffee at <em>every</em> price — the entire Demand curve <strong>shifts right (ΔD)</strong>!",
    intuitionAr: "لو سعر القهوة زاد من 40 لـ 60 جنيه، هتقلل استهلاكك وده تحرّك على نفس منحنى الطلب (Movement Along). لكن لو مرتبك زاد أو سعر الشاي غلي، هتشتري قهوة أكتر عند نفس السعر — وهنا منحنى الطلب كله بيتنقل يمين (Shift Right)!",
    parts: [
      {
        num: "PART 1",
        title: "The #1 Exam Distinction: Movement Along vs. Shift",
        items: [
          {
            head: "Change in Quantity Demanded (ΔQd) vs. Change in Demand (ΔD)",
            def: "• <strong>Movement Along the Curve (ΔQd or ΔQs):</strong> Caused <strong>ONLY</strong> by a change in the good's <strong>own price (ΔP)</strong>, holding all other factors constant (ceteris paribus).<br>• <strong>Shift of the Entire Curve (ΔD or ΔS):</strong> Caused by any <strong>non-price determinant</strong>. <strong>Increase = Shift Right</strong>; <strong>Decrease = Shift Left</strong>.<br>• <strong>Relative Price:</strong> Money Price of X ÷ Money Price of Y = Opportunity Cost.",
            ar: "أكبر فخ في الامتحان: تغيّر سعر السلعة نفسها عمره ما ينقل المنحنى أبداً — بيعمل حركة على نفس الخط بس! الانتقال يمين أو شمال بيحصل بس بسبب العوامل التانية غير السعر.",
            ex: "<strong>Exam Trap:</strong> 'An increase in the price of coffee shifts the demand curve for coffee to the left' → <strong>FALSE!</strong> It causes an upward movement along the coffee demand curve."
          }
        ],
        graph: "demand_shift"
      },
      {
        num: "PART 2",
        title: "Law of Demand & The 6 Demand Shifters",
        items: [
          {
            head: "Law of Demand (Inverse Relationship)",
            def: "Other things remaining the same: <strong>P ↑ ⇒ Qd ↓</strong> and <strong>P ↓ ⇒ Qd ↑</strong>. Requires 3 conditions: (1) Want it, (2) Can afford it, (3) Definite plan to buy.",
            ar: "قانون الطلب علاقة عكسية بين السعر والكمية المطلوبة، وله 3 شروط: الرغبة + القدرة المالية + خطة شراء محددة."
          },
          {
            head: "6 Non-Price Factors That Shift Demand",
            def: "1. <strong>Substitutes (Meat/Chicken, Coffee/Tea):</strong> Py ↑ ⇒ Dx shifts <strong>Right</strong> (direct).<br>2. <strong>Complements (Cars/Gasoline):</strong> Py ↑ ⇒ Dx shifts <strong>Left</strong> (inverse).<br>3. <strong>Income — Normal Good:</strong> Income ↑ ⇒ D shifts <strong>Right</strong>.<br>4. <strong>Income — Inferior Good (e.g., frozen food/bus rides):</strong> Income ↑ ⇒ D shifts <strong>Left</strong>.<br>5. <strong>Expected Future Price / Income:</strong> Expect higher price tomorrow ⇒ D shifts <strong>Right</strong> today.<br>6. <strong>Population &amp; Preferences:</strong> Larger population or favorable tastes ⇒ D shifts <strong>Right</strong>.",
            ar: "البدائل علاقتها طردية، والمكملات عكسية. والسلعة الرديئة (Inferior) لما دخلك يزيد بتقلل شرائها فينتقل طلبها لليسار."
          }
        ]
      },
      {
        num: "PART 3",
        title: "Law of Supply & Supply Shifters",
        items: [
          {
            head: "Law of Supply (Positive Relationship) & Shifters",
            def: "<strong>Law of Supply:</strong> <strong>P ↑ ⇒ Qs ↑</strong> and <strong>P ↓ ⇒ Qs ↓</strong> (direct relationship).<br><strong>Key Supply Shifters:</strong><br>• <strong>Input / Energy / Wage Costs ↑</strong> ⇒ Supply shifts <strong>Left</strong> (costs ↓ ⇒ Right).<br>• <strong>Technology Advance</strong> ⇒ Supply shifts <strong>Right</strong>.<br>• <strong>Taxes ↑</strong> ⇒ Supply shifts <strong>Left</strong> | <strong>Government Subsidies ↑</strong> ⇒ Supply shifts <strong>Right</strong>.<br>• <strong>Substitutes in Production:</strong> Py ↑ ⇒ Sx shifts <strong>Left</strong> | <strong>Complements in Production:</strong> Py ↑ ⇒ Sx shifts <strong>Right</strong>.<br>• <strong>Number of Sellers ↑</strong> ⇒ Supply shifts <strong>Right</strong>.",
            ar: "أي حاجة تخص تكلفة الخامات، الأجور، الطاقة، التكنولوجيا، أو الضرائب والإعانات بتأثر على منحنى العرض (Supply) فقط ولا تنقل منحنى الطلب أبداً!",
            ex: "<strong>Example:</strong> Higher wages for steel workers or higher electricity bills → Car <strong>Supply shifts LEFT</strong> (Demand does not move)."
          }
        ],
        graph: "supply_shift"
      }
    ],
    exercises: [
      { q: "Coffee price increases. What happens to the coffee market vs. the tea market?", a: "Coffee: <strong>upward movement along D</strong> (lower Qd, no shift). Tea (substitute): <strong>Demand shifts RIGHT</strong>." },
      { q: "New robotics technology reduces smartphone assembly costs. Which curve shifts and how?", a: "Smartphone <strong>Supply shifts RIGHT</strong> (Demand curve is unaffected)." },
      { q: "Consumer incomes rise and demand for instant noodles falls. What type of good are instant noodles?", a: "An <strong>Inferior Good</strong> (Income ↑ ⇒ D shifts Left)." }
    ],
    revisionRows: [
      ["Own Price Change (ΔP)", "Movement ALONG the curve (ΔQd or ΔQs) — NEVER a shift!"],
      ["Substitutes (Coffee/Tea)", "Price of Tea ↑ ⇒ Demand for Coffee shifts RIGHT"],
      ["Complements (Car/Gas)", "Price of Gas ↑ ⇒ Demand for Cars shifts LEFT"],
      ["Normal vs. Inferior", "Income ↑ ⇒ Normal D Right | Inferior D Left"],
      ["Input Costs / Wages / Tax", "Higher cost or tax ⇒ Supply shifts LEFT (never Demand)"],
      ["Tech / Subsidy / More Firms", "Supply shifts RIGHT"]
    ],
    mcqs: [
      {
        q: "Q1. Higher wages for auto factory workers will:",
        opts: ["A) Shift the demand curve for cars left", "B) Shift the supply curve of cars left", "C) Shift the supply curve of cars right", "D) Cause a movement along the supply curve only"],
        ans: 1,
        fbEn: "Correct: Wages are an input cost, which shifts the Supply curve of cars to the LEFT.",
        fbAr: "الإجابة B: الأجور تكلفة إنتاج فبتنقل منحنى العرض (Supply) لليسار."
      },
      {
        q: "Q2. If the price of gasoline rises sharply, what happens to the demand curve for large SUVs (complements)?",
        opts: ["A) Shifts right", "B) Shifts left", "C) Does not shift (movement along)", "D) Becomes vertical"],
        ans: 1,
        fbEn: "Correct: Gasoline and SUVs are complements — higher gas prices reduce demand for SUVs (D shifts LEFT).",
        fbAr: "الإجابة B: البنزين والعربيات سلع مكملة، فغلاء البنزين ينقل طلب العربيات لليسار."
      },
      {
        q: "Q3. A decrease in the price of a good itself causes:",
        opts: ["A) A rightward shift of the demand curve", "B) A leftward shift of the supply curve", "C) A downward movement along the demand curve (increase in Qd)", "D) Both curves to shift"],
        ans: 2,
        fbEn: "Correct: Own-price changes ONLY move you along the existing curve (P ↓ ⇒ Qd ↑).",
        fbAr: "الإجابة C: تغير سعر السلعة نفسها يعمل تحرك على نفس المنحنى فقط (زيادة الكمية المطلوبة)."
      }
    ]
  },

  ch3: {
    subtitle: "Complete Chapter Walkthrough • Lectures 5 & 6 (Market Equilibrium, 8 Shift Cases & Price Controls)",
    intuitionEn: "Imagine an apartment rental market balanced at <strong>$600/month (P*)</strong>. If the government sets a legal maximum rent of <strong>$400 (Price Ceiling below P*)</strong>, way more renters want apartments while landlords pull units off the market → instant <strong>Shortage</strong> and <strong>Black Market</strong>! Conversely, a <strong>Minimum Wage (Price Floor above P*)</strong> creates a <strong>Labor Surplus (Unemployment)</strong>.",
    intuitionAr: "تخيل سوق شقق متوازن عند 6,000 جنيه. لو الحكومة حطت سقف إيجار 4,000 جنيه تحت التوازن (Price Ceiling)، الطلب يزيد والعرض يقل ← يحصل عجز (Shortage) وسوق سوداء! والعكس في الحد الأدنى للأجور فوق التوازن (Price Floor) ← يعمل فائض عمالة (بطالة).",
    parts: [
      {
        num: "PART 1",
        title: "Market Equilibrium, Surplus & Shortage",
        items: [
          {
            head: "How Prices Clear the Market",
            def: "• <strong>Equilibrium (P = P*):</strong> <strong>Qd = Qs</strong> (no shortage, no surplus).<br>• <strong>Above P* (P &gt; P*):</strong> <strong>Qs &gt; Qd</strong> → <strong>Surplus</strong> puts downward pressure on price (P ↓).<br>• <strong>Below P* (P &lt; P*):</strong> <strong>Qd &gt; Qs</strong> → <strong>Shortage</strong> puts upward pressure on price (P ↑).",
            ar: "فوق سعر التوازن يحصل فائض (Surplus) فيضغط على السعر للنزول؛ تحت سعر التوازن يحصل عجز (Shortage) فيضغط على السعر للصعود لحد ما نرجع لنقطة التوازن."
          }
        ],
        graph: "equilibrium"
      },
      {
        num: "PART 2",
        title: "The 8 Shift Cases (Single & Simultaneous Shifts)",
        items: [
          {
            head: "Single Shifts (Cases 1–4)",
            def: "• <strong>D ↑ (Right):</strong> P* ↑, Q* ↑<br>• <strong>D ↓ (Left):</strong> P* ↓, Q* ↓<br>• <strong>S ↑ (Right):</strong> P* ↓, Q* ↑<br>• <strong>S ↓ (Left):</strong> P* ↑, Q* ↓",
            ar: "في انتقال منحنى واحد: الطلب بيحرّك السعر والكمية في نفس الاتجاه، أما العرض فيحرّك الكمية معاه والسعر عكسه."
          },
          {
            head: "Simultaneous Shifts (Cases 5–8) — The 'Uncertain' Rule",
            def: "• <strong>Both D ↑ &amp; S ↑:</strong> Q* definitely <strong>↑</strong>, P* is <strong>Uncertain (?)</strong>.<br>• <strong>Both D ↓ &amp; S ↓:</strong> Q* definitely <strong>↓</strong>, P* is <strong>Uncertain (?)</strong>.<br>• <strong>D ↑ &amp; S ↓:</strong> P* definitely <strong>↑</strong>, Q* is <strong>Uncertain (?)</strong>.<br>• <strong>D ↓ &amp; S ↑:</strong> P* definitely <strong>↓</strong>, Q* is <strong>Uncertain (?)</strong>.",
            ar: "قاعدة ذهبية: لو الطلب والعرض اتحركوا في نفس الاتجاه ← الكمية مؤكدة والسعر Uncertain. لو اتحركوا عكس بعض ← السعر مؤكد والكمية Uncertain.",
            ex: "<strong>Exam Tip:</strong> Whenever BOTH curves shift and magnitudes aren't given, one variable MUST be written as <strong>Uncertain (Ambiguous)</strong>!"
          }
        ]
      },
      {
        num: "PART 3",
        title: "Government Price Controls: Ceiling vs. Floor",
        items: [
          {
            head: "Binding Price Ceiling vs. Binding Price Floor",
            def: "• <strong>Price Ceiling (Legal Maximum, e.g., Rent/Food Cap):</strong> Binding ONLY when set <strong>BELOW P*</strong> → creates <strong>Shortage (Qd − Qs)</strong>, queuing, discrimination, and <strong>Black Market (P_BM &gt; P*)</strong>. <strong>Fix:</strong> Subsidies/imports to <strong>Shift Supply Right</strong>.<br>• <strong>Price Floor (Legal Minimum, e.g., Minimum Wage / Crops):</strong> Binding ONLY when set <strong>ABOVE P*</strong> → creates <strong>Surplus (Qs − Qd)</strong> (unemployment in labor markets). <strong>Fix:</strong> Government buys surplus → <strong>Shift Demand Right</strong>.",
            ar: "السقف السعري لازم يكون تحت P* عشان يبقى فعّال (لو فوق P* بيكون غير فعّال Non-binding). والأرضية السعرية لازم تكون فوق P* عشان تبقى فعّالة."
          }
        ],
        graph: "price_controls"
      }
    ],
    exercises: [
      { q: "Equilibrium rent is $600. What happens if the city sets a price ceiling of $800?", a: "<strong>No effect (Non-binding)</strong> — a ceiling above P* does not restrict the market." },
      { q: "If Demand increases AND Supply decreases at the same time, what happens to P* and Q*?", a: "<strong>P* definitely rises</strong>, while <strong>Q* is uncertain</strong>." },
      { q: "How can the government eliminate a shortage caused by a binding price ceiling?", a: "Encourage production via subsidies or imports to <strong>shift Supply Right (S → S')</strong>." }
    ],
    revisionRows: [
      ["P > P* (Above Eq.)", "Qs > Qd → Surplus → Price falls back to P*"],
      ["P < P* (Below Eq.)", "Qd > Qs → Shortage → Price rises back to P*"],
      ["Same-Direction Shifts", "Q* is certain (↑ or ↓), P* is Uncertain"],
      ["Opposite-Direction Shifts", "P* is certain (↑ or ↓), Q* is Uncertain"],
      ["Binding Price Ceiling", "Set BELOW P* → Shortage & Black Market → Fix: Shift S Right"],
      ["Binding Price Floor", "Set ABOVE P* → Surplus / Unemployment → Fix: Shift D Right"]
    ],
    mcqs: [
      {
        q: "Q1. A price ceiling set ABOVE the equilibrium price will result in:",
        opts: ["A) A persistent shortage", "B) A persistent surplus", "C) No effect (non-binding)", "D) A black market"],
        ans: 2,
        fbEn: "Correct: A ceiling only binds when set BELOW P*. Above P*, the market stays at equilibrium.",
        fbAr: "الإجابة C: السقف السعري فوق التوازن غير فعّال (Non-binding) ولا يؤثر على السوق."
      },
      {
        q: "Q2. If both Demand and Supply increase simultaneously:",
        opts: ["A) Both P* and Q* definitely rise", "B) Q* definitely rises, P* is uncertain", "C) P* definitely rises, Q* is uncertain", "D) Both P* and Q* fall"],
        ans: 1,
        fbEn: "Correct: Both shifts push Q* up, while D↑ pushes P* up and S↑ pushes P* down → P* is uncertain.",
        fbAr: "الإجابة B: الاتنين بيزودوا الكمية Q* حتماً، لكن تأثيرهم على السعر P* متعاكس فيبقى غير مؤكد."
      },
      {
        q: "Q3. A binding minimum wage in a competitive labor market is an example of a:",
        opts: ["A) Price ceiling causing a labor shortage", "B) Price floor causing unemployment (labor surplus)", "C) Price ceiling causing a surplus", "D) Non-binding price control"],
        ans: 1,
        fbEn: "Correct: Minimum wage is a Price Floor set above the equilibrium wage, creating a surplus of workers (unemployment).",
        fbAr: "الإجابة B: الحد الأدنى للأجور مثال على Price Floor فوق التوازن ويسبب فائض عمالة (بطالة)."
      }
    ]
  },

  ch4: {
    subtitle: "Complete Chapter Walkthrough • Lectures 9 & 10 (PED, Total Revenue, IED, CPED & PES)",
    intuitionEn: "If a pharmacy raises the price of life-saving insulin by 20%, patients still buy almost the same amount → <strong>Inelastic</strong>, so Total Revenue <strong>rises</strong>! If one pizza shop raises prices by 20%, customers switch to competitors and sales drop 50% → <strong>Elastic</strong>, so Total Revenue <strong>falls</strong>!",
    intuitionAr: "لو صيدلية رفعت سعر الأنسولين 20%، المريض هيشتريه برضو فالكمية ما بتقلش ← طلب غير مرن (Inelastic) والإيراد يزيد! لكن لو مطعم بيتزا رفع السعر 20% والناس راحت لمطاعم تانية ← طلب مرن (Elastic) والإيراد يقل!",
    parts: [
      {
        num: "PART 1",
        title: "Price Elasticity of Demand (PED) & Midpoint Formula",
        items: [
          {
            head: "Midpoint Formula & 5 Categories",
            def: "<strong>PED = [(Q₂ − Q₁) ÷ ((Q₁ + Q₂) / 2)] ÷ [(P₂ − P₁) ÷ ((P₁ + P₂) / 2)]</strong>.<br>Always negative (Law of Demand); we use <strong>|PED|</strong>:<br>• <strong>|PED| &gt; 1:</strong> Elastic (flat curve, many substitutes).<br>• <strong>|PED| &lt; 1:</strong> Inelastic (steep curve, necessities, few substitutes).<br>• <strong>|PED| = 1:</strong> Unit Elastic.<br>• <strong>|PED| = 0:</strong> Perfectly Inelastic (vertical line).<br>• <strong>|PED| = ∞:</strong> Perfectly Elastic (horizontal line).",
            ar: "بنستخدم قانون المنتصف (Midpoint) دايماً، وبناخد القيمة المطلقة |PED|. المنحنى المفرود = مرن، والواقف = غير مرن، والعمودي = عديم المرونة (0)، والأفقي = لا نهائي المرونة (∞).",
            ex: "<strong>Worked Example:</strong> P drops from $5 to $4.50; Q rises from 100 to 120.<br>%ΔQ = 20 ÷ 110 = +18.18% | %ΔP = −0.50 ÷ 4.75 = −10.53% → <strong>|PED| = 1.73 &gt; 1 (Elastic)</strong>."
          }
        ],
        graph: "elasticity"
      },
      {
        num: "PART 2",
        title: "Total Revenue (TR = P × Q) Golden Rule",
        items: [
          {
            head: "How Price Changes Affect Total Revenue",
            def: "• <strong>Elastic (|PED| &gt; 1):</strong> P &amp; TR move in <strong>OPPOSITE</strong> directions (cut price P↓ ⇒ TR ↑; raise price P↑ ⇒ TR ↓).<br>• <strong>Inelastic (|PED| &lt; 1):</strong> P &amp; TR move in the <strong>SAME</strong> direction (raise price P↑ ⇒ TR ↑; cut price P↓ ⇒ TR ↓).<br>• <strong>Unit Elastic (|PED| = 1):</strong> TR is <strong>maximized / constant</strong>.<br>• <strong>Linear Demand Curve Trap:</strong> Elasticity is NOT constant along a straight-line demand curve! Upper half = Elastic, Midpoint = Unit, Lower half = Inelastic.",
            ar: "عايز تزود الإيراد؟ لو السلعة مرنة اعمل خصم (P↓)، لو غير مرنة ارفع السعر (P↑). وعلى أي خط طلب مستقيم المرونة بتتغير من فوق لتحت (مرن فوق ← وحدة في النص ← غير مرن تحت)."
          }
        ]
      },
      {
        num: "PART 3",
        title: "Income (IED), Cross-Price (CPED) & Supply (PES) Elasticities",
        items: [
          {
            head: "KEEP THE SIGN (+ or −) for IED & CPED!",
            def: "• <strong>IED = %ΔQd ÷ %ΔIncome:</strong><br>  — <strong>IED &gt; 0 (+):</strong> Normal Good (<strong>0 &lt; IED &lt; 1</strong> = Necessity; <strong>IED &gt; 1</strong> = Luxury).<br>  — <strong>IED &lt; 0 (−):</strong> Inferior Good.<br>• <strong>CPED = %ΔQx ÷ %ΔPy:</strong><br>  — <strong>CPED &gt; 0 (+):</strong> Substitutes.<br>  — <strong>CPED &lt; 0 (−):</strong> Complements.<br>  — <strong>CPED = 0:</strong> Unrelated goods.<br>• <strong>PES = %ΔQs ÷ %ΔP:</strong> Always positive (+); higher in the <strong>Long Run</strong> than Short Run.",
            ar: "في IED و CPED اوعى تشيل الإشارة (+ أو −) لأنها اللي بتحدد نوع السلعة! الموجب في IED = عادية والسالب = رديئة؛ الموجب في CPED = بديلتان والسالب = مكملتان."
          }
        ]
      }
    ],
    exercises: [
      { q: "If CPED between Product X and Product Y is −0.85, how are they related?", a: "Negative CPED ⇒ <strong>Complements</strong> (e.g., printers and ink)." },
      { q: "If IED = +2.3 for luxury watches, classify the good.", a: "Positive and greater than 1 ⇒ <strong>Normal Luxury Good</strong>." },
      { q: "A café raises coffee prices and its Total Revenue rises. Is coffee demand elastic or inelastic?", a: "P ↑ and TR ↑ (same direction) ⇒ <strong>Inelastic (|PED| &lt; 1)</strong>." }
    ],
    revisionRows: [
      ["|PED| > 1 (Elastic)", "Flat curve; many substitutes; P ↓ ⇒ TR ↑ (opposite)"],
      ["|PED| < 1 (Inelastic)", "Steep curve; necessity; P ↑ ⇒ TR ↑ (same direction)"],
      ["Vertical / Horizontal D", "Vertical: |PED| = 0 (Perfectly Inelastic) | Horizontal: |PED| = ∞"],
      ["IED Sign", "(+) Normal (0–1 Necessity, >1 Luxury) | (−) Inferior"],
      ["CPED Sign", "(+) Substitutes | (−) Complements | (0) Unrelated"],
      ["PES", "Always positive; more elastic over longer time horizons"]
    ],
    mcqs: [
      {
        q: "Q1. If a 10% price cut causes quantity demanded to rise by 25%, demand is:",
        opts: ["A) Inelastic and TR falls", "B) Elastic and TR rises", "C) Unit elastic and TR is unchanged", "D) Perfectly inelastic"],
        ans: 1,
        fbEn: "Correct: |PED| = 25% ÷ 10% = 2.5 > 1 (Elastic), so lowering price increases Total Revenue.",
        fbAr: "الإجابة B: المرونة = 2.5 > 1 (مرن)، وبالتالي خفض السعر يرفع الإيراد الكلي."
      },
      {
        q: "Q2. A negative Cross-Price Elasticity of Demand (CPED < 0) means the two goods are:",
        opts: ["A) Substitutes", "B) Complements", "C) Inferior goods", "D) Unrelated"],
        ans: 1,
        fbEn: "Correct: Negative CPED always indicates Complements; positive CPED indicates Substitutes.",
        fbAr: "الإجابة B: الإشارة السالبة في CPED تعني أن السلعتين مكملتان (Complements)."
      },
      {
        q: "Q3. Moving downward along a straight-line downward-sloping demand curve, |PED|:",
        opts: ["A) Remains constant", "B) Increases continuously", "C) Decreases from elastic to unit elastic to inelastic", "D) Is always equal to 1"],
        ans: 2,
        fbEn: "Correct: Slope is constant, but elasticity falls as you move down a linear demand curve.",
        fbAr: "الإجابة C: على الخط المستقيم بتقل المرونة كل ما ننزل لتحت (مرن ← وحدة ← غير مرن)."
      }
    ]
  },

  ch5: {
    subtitle: "Complete Chapter Walkthrough • Lecture 11 (Short-Run Production: TP, AP, MP & 3 Stages)",
    intuitionEn: "Picture a small bakery with <strong>1 fixed oven (Capital)</strong>. Hiring worker #1 and worker #2 boosts output fast through specialization. But crowding 10 workers around 1 oven means they bump into each other and each new worker adds less extra output — that is the <strong>Law of Diminishing Marginal Returns</strong>!",
    intuitionAr: "تخيل مخبز فيه فرن واحد ثابت (Capital). أول عاملين هيزودوا الإنتاج بسرعة، لكن لما تحشر 10 عمال قدام فرن واحد هيخبطوا في بعض وإنتاج كل عامل جديد يبدأ يقل — ده قانون تناقص الغلة الحدية (Law of Diminishing Marginal Returns).",
    parts: [
      {
        num: "PART 1",
        title: "Short Run vs. Long Run & Production Formulas",
        items: [
          {
            head: "Time Horizons & TP / AP / MP",
            def: "• <strong>Short Run:</strong> At least ONE input is fixed (usually Capital/Plant size); Labour (L) is variable.<br>• <strong>Long Run:</strong> ALL inputs are variable.<br>• <strong>Average Product:</strong> <strong>AP = TP ÷ L</strong><br>• <strong>Marginal Product:</strong> <strong>MP = ΔTP ÷ ΔL</strong> (extra output from 1 more worker).",
            ar: "في الأجل القصير فيه عنصر ثابت على الأقل، وفي الطويل كل العناصر متغيرة. الناتج المتوسط AP = الإجمالي ÷ عدد العمال، والحدي MP = التغير في TP ÷ التغير في L.",
            ex: "<strong>Worked Example:</strong> 3 workers produce TP = 60; 4 workers produce TP = 72.<br><strong>MP₄ = (72 − 60) ÷ (4 − 3) = 12</strong> | <strong>AP₄ = 72 ÷ 4 = 18</strong>."
          }
        ]
      },
      {
        num: "PART 2",
        title: "Golden Curve Relationships & The 3 Stages of Production",
        items: [
          {
            head: "MP vs. AP & TP Rules",
            def: "• When <strong>MP &gt; AP</strong> ⇒ AP is rising.<br>• When <strong>MP &lt; AP</strong> ⇒ AP is falling.<br>• <strong>MP cuts AP at AP's exact maximum!</strong><br>• When <strong>MP = 0</strong> ⇒ <strong>TP reaches its MAXIMUM!</strong><br>• When <strong>MP &lt; 0</strong> ⇒ TP is falling (negative returns).",
            ar: "لو MP أكبر من AP فـ AP بيزيد، ولو أقل منه بيقل، وMP بيقطع AP عند أعلى قمة لـ AP. ولما MP = 0 يوصل الإنتاج الكلي TP لأقصى قمة."
          },
          {
            head: "The 3 Stages of Production (Where Should a Firm Operate?)",
            def: "• <strong>Stage I:</strong> From L = 0 until AP reaches its maximum (MP &gt; AP).<br>• <strong>Stage II (The Rational / Economic Zone):</strong> From <strong>AP max (MP = AP)</strong> until <strong>MP = 0 (TP max)</strong>. <strong>Every rational firm operates ONLY in Stage II!</strong><br>• <strong>Stage III:</strong> <strong>MP &lt; 0</strong> and TP falls — irrational to hire more workers.",
            ar: "أي شركة عاقلة بتشتغل دايماً في المرحلة التانية (Stage II) فقط: من عند أقصى AP لحد ما MP = 0."
          }
        ],
        graph: "production_stages"
      }
    ],
    exercises: [
      { q: "When does the Law of Diminishing Marginal Returns begin?", a: "As soon as <strong>MP starts to decline</strong> (NOT when TP starts to fall!)." },
      { q: "At L = 5, AP = 20 and MP = 14. Is AP rising or falling?", a: "Since <strong>MP (14) &lt; AP (20)</strong>, <strong>AP is falling</strong>." },
      { q: "Which stage of production is the only rational operating zone?", a: "<strong>Stage II</strong> (between AP max and TP max where MP = 0)." }
    ],
    revisionRows: [
      ["Short Run vs. Long Run", "SR: ≥1 fixed input | LR: all inputs variable"],
      ["AP & MP Formulas", "AP = TP ÷ L | MP = ΔTP ÷ ΔL"],
      ["Diminishing Returns", "Starts when MP begins to fall (fixed input gets crowded)"],
      ["MP cuts AP", "Always at Maximum AP"],
      ["Maximum TP", "Occurs exactly when MP = 0"],
      ["Rational Zone", "Stage II ONLY (from AP max to MP = 0)"]
    ],
    mcqs: [
      {
        q: "Q1. Total Product (TP) reaches its maximum when:",
        opts: ["A) AP is at its maximum", "B) MP is at its maximum", "C) MP equals zero (MP = 0)", "D) MP is negative"],
        ans: 2,
        fbEn: "Correct: As long as MP > 0, TP keeps rising; TP peaks exactly where MP = 0.",
        fbAr: "الإجابة C: الإنتاج الكلي TP يوصل لأقصى قمة بالظبط لما MP = 0."
      },
      {
        q: "Q2. When Marginal Product (MP) is greater than Average Product (AP):",
        opts: ["A) AP must be rising", "B) AP must be falling", "C) TP must be falling", "D) The firm is in Stage III"],
        ans: 0,
        fbEn: "Correct: Just like a high test grade pulls your GPA up, MP > AP always pulls AP upward.",
        fbAr: "الإجابة A: طالما MP أعلى من AP فلازم AP يكون في حالة زيادة."
      },
      {
        q: "Q3. A rational profit-maximizing firm will operate in:",
        opts: ["A) Stage I only", "B) Stage II only", "C) Stage III only", "D) Both Stage I and Stage III"],
        ans: 1,
        fbEn: "Correct: Stage II (from AP max to TP max) is the only rational zone of production.",
        fbAr: "الإجابة B: المنطقة الاقتصادية الرشيدة للشركة هي Stage II فقط."
      }
    ]
  },

  ch6: {
    subtitle: "Complete Chapter Walkthrough • Lecture 12 (Short-Run Cost Curves: TFC, TVC, TC, AFC, AVC, ATC & MC)",
    intuitionEn: "Open a coffee shop: your monthly rent is <strong>$1,000</strong> even if you sell 0 cups — that's <strong>Total Fixed Cost (TFC)</strong>. Coffee beans, milk, and cups rise with every cup sold — that's <strong>Total Variable Cost (TVC)</strong>. Together they give <strong>TC = TFC + TVC</strong>!",
    intuitionAr: "تخيل فتحت كافيه وإيجاره ثابت كل شهر حتى لو ما بعتش ولا كوباية (TFC). أما البن واللبن والأكواب فدي تكاليف متغيرة (TVC) بتزيد مع كل كوباية تبيعها. ومجموع الاتنين هو TC = TFC + TVC.",
    parts: [
      {
        num: "PART 1",
        title: "Total Costs & The Golden Q = 0 Table Trick",
        items: [
          {
            head: "TFC, TVC & TC",
            def: "• <strong>TC = TFC + TVC</strong><br>• <strong>At Q = 0:</strong> TVC = 0, so <strong>TC = TFC</strong>! And <strong>TFC is identical at every output level</strong>.<br>• <strong>Economic Cost = Explicit Costs</strong> (out-of-pocket payments) + <strong>Implicit Costs</strong> (opportunity cost of owner's own resources).",
            ar: "أهم خدعة في مسائل الجداول: بص على صف Q = 0 — الرقم اللي تحت TC هو نفسه TFC لكل الجدول كله!",
            ex: "<strong>Worked Example:</strong> At Q = 0, TC = $100 → <strong>TFC = $100 everywhere</strong>. At Q = 5, if TC = $260, then <strong>TVC = 260 − 100 = $160</strong>."
          }
        ]
      },
      {
        num: "PART 2",
        title: "Per-Unit Costs (AFC, AVC, ATC & MC) & Curve Relationships",
        items: [
          {
            head: "All 4 Per-Unit Formulas",
            def: "• <strong>AFC = TFC ÷ Q</strong> (continuously falls as Q increases — 'spreading overhead').<br>• <strong>AVC = TVC ÷ Q</strong><br>• <strong>ATC = TC ÷ Q = AFC + AVC</strong><br>• <strong>MC = ΔTC ÷ ΔQ = ΔTVC ÷ ΔQ</strong> (TFC never affects MC!).",
            ar: "الـ AFC بتقل باستمرار كل ما الإنتاج يزيد (عشان بنقسم رقم ثابت على Q أكبر)، وعشان كده المسافة بين ATC و AVC بتصغر كل ما Q تزيد. وMC ما بتتأثرش بـ TFC أبداً."
          },
          {
            head: "Why MC Cuts AVC & ATC at Their Minimums",
            def: "• <strong>MC &lt; ATC</strong> ⇒ ATC falls | <strong>MC &gt; ATC</strong> ⇒ ATC rises.<br>• <strong>MC intersects BOTH AVC and ATC at their exact minimum points!</strong><br>• MC, AVC, and ATC are all <strong>U-shaped</strong> due to the Law of Diminishing Marginal Returns (MC is the mirror image of MP!).",
            ar: "منحنيات MC و AVC و ATC كلها على شكل حرف U بسبب قانون تناقص الغلة، والـ MC دايماً بيقطع AVC و ATC عند أقل نقطة في كل واحد فيهم."
          }
        ],
        graph: "cost_curves"
      }
    ],
    exercises: [
      { q: "At Q = 0, TC = $120. At Q = 4, TC = $300. Find TFC, TVC, AFC, AVC, and ATC at Q = 4.", a: "<strong>TFC = $120</strong>, <strong>TVC = 300 − 120 = $180</strong>, <strong>AFC = 120 ÷ 4 = $30</strong>, <strong>AVC = 180 ÷ 4 = $45</strong>, <strong>ATC = 300 ÷ 4 = $75</strong> (check: 30 + 45 = 75)." },
      { q: "Does an increase in factory rent (TFC) change Marginal Cost (MC)?", a: "<strong>NO!</strong> MC depends only on ΔTVC (variable costs), never on fixed costs." },
      { q: "What is the vertical distance between ATC and AVC equal to?", a: "<strong>AFC (Average Fixed Cost)</strong> — which gets smaller as output Q increases." }
    ],
    revisionRows: [
      ["At Q = 0 Trick", "TVC = 0, so TC = TFC (constant for all Q)"],
      ["ATC Identity", "ATC = TC ÷ Q = AFC + AVC"],
      ["AFC Behavior", "Always decreases as Q increases (ATC & AVC get closer)"],
      ["Marginal Cost (MC)", "MC = ΔTC ÷ ΔQ = ΔTVC ÷ ΔQ (unaffected by TFC)"],
      ["MC Intersection", "MC cuts BOTH AVC and ATC at their minimum points"],
      ["U-Shaped Curves", "Caused by the Law of Diminishing Marginal Returns"]
    ],
    mcqs: [
      {
        q: "Q1. If a firm produces 0 units and its Total Cost is $200, what is its TFC at Q = 10?",
        opts: ["A) $0", "B) $20", "C) $200", "D) $2,000"],
        ans: 2,
        fbEn: "Correct: At Q = 0, TC = TFC = $200, and Total Fixed Cost stays $200 at every output level.",
        fbAr: "الإجابة C: عند Q = 0 يكون TC = TFC = $200 وتفضل ثابتة عند أي كمية إنتاج."
      },
      {
        q: "Q2. Marginal Cost (MC) intersects Average Total Cost (ATC) at:",
        opts: ["A) The maximum point of ATC", "B) The minimum point of ATC", "C) The minimum point of AFC", "D) Where Q = 0"],
        ans: 1,
        fbEn: "Correct: MC always cuts both AVC and ATC at their exact minimum points.",
        fbAr: "الإجابة B: التكلفة الحدية MC تقطع دائماً AVC و ATC عند أقل نقطة (Minimum)."
      },
      {
        q: "Q3. As output increases, the vertical distance between ATC and AVC:",
        opts: ["A) Increases", "B) Remains constant", "C) Decreases because AFC falls", "D) Equals Marginal Cost"],
        ans: 2,
        fbEn: "Correct: ATC − AVC = AFC = TFC ÷ Q, which continuously decreases as Q rises.",
        fbAr: "الإجابة C: المسافة بينهم تساوي AFC، وهي تقل باستمرار كل ما الإنتاج يزيد."
      }
    ]
  }
};
