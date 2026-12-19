# Generate 64+ golden test cases using ONLY the official WHO `anthro` R package.
# Never uses any code from this app.
# Usage: Rscript scripts/validate/generate_golden.R > tests/fixtures/golden-anthro.json

library(anthro)
library(jsonlite)

add_case <- function(list_acc, sex, age_days, weight, lenhei, measure, headc) {
  res <- anthro_zscores(
    sex = sex,
    age = age_days,
    is_age_in_month = FALSE,
    weight = weight,
    lenhei = lenhei,
    measure = measure,
    headc = headc
  )
  list_acc[[length(list_acc) + 1]] <- list(
    sex = sex,
    age_days = age_days,
    weight = weight,
    lenhei = lenhei,
    measure = measure,
    headc = headc,
    zwei = if (is.na(res$zwei)) NA else round(res$zwei, 4),
    zlen = if (is.na(res$zlen)) NA else round(res$zlen, 4),
    zwfl = if (is.na(res$zwfl)) NA else round(res$zwfl, 4),
    zhc  = if (is.na(res$zhc))  NA else round(res$zhc, 4),
    zbmi = if (is.na(res$zbmi)) NA else round(res$zbmi, 4)
  )
  list_acc
}

results <- list()

# 1. Core grid across all 4 age buckets (0-28d, 1-12m, 12-24m, 24-60m) x both sexes
grid_ages <- c(0, 1, 14, 28, 60, 180, 365, 500, 729, 730, 731, 1095, 1460, 1825, 1856)
for (s in c("M", "F")) {
  for (d in grid_ages) {
    w <- if (d <= 28) 3.4 else if (d <= 365) 7.8 else if (d <= 730) 10.8 else if (d <= 1460) 14.5 else 18.2
    h <- if (d <= 28) 50.5 else if (d <= 365) 68.0 else if (d <= 730) 82.0 else if (d <= 1460) 96.0 else 109.0
    hc <- if (d <= 28) 35.0 else if (d <= 365) 43.0 else if (d <= 730) 47.0 else 50.0
    m <- if (d < 731) "l" else "h"
    results <- add_case(results, s, d, w, h, m, hc)
  }
}

# 2. Boundary length/height cases: WFL (45.0 & 110.0 cm) and WFH (65.0 & 120.0 cm)
for (s in c("M", "F")) {
  results <- add_case(results, s, 10,  2.5,  45.0,  "l", 32.0)
  results <- add_case(results, s, 700, 18.0, 110.0, "l", 48.0)
  results <- add_case(results, s, 750, 7.2,  65.0,  "h", 45.0)
  results <- add_case(results, s, 1800, 22.0, 120.0, "h", 51.0)
}

# 3. Lying/standing adjustment cases (<24m measured standing 'h', >=24m measured lying 'l')
for (s in c("M", "F")) {
  results <- add_case(results, s, 365,  9.5,  75.0, "h", 46.0)
  results <- add_case(results, s, 729, 11.2,  84.0, "h", 47.5)
  results <- add_case(results, s, 730, 11.3,  84.5, "h", 47.6)
  results <- add_case(results, s, 731, 11.4,  85.0, "l", 47.7)
  results <- add_case(results, s, 1095, 14.0, 95.0, "l", 49.5)
}

# 4. Extreme |z| > 3 for weight-based indicators (WAZ, WHZ/WFL/WFH, BMI) + HC tails
extremes <- list(
  list("M", 365,  16.5, 75.0, "l", 40.0), # high weight, low HC
  list("F", 365,  5.0,  74.0, "l", 51.0), # low weight, high HC
  list("M", 1095, 25.0, 96.0, "h", 43.0), # high weight, low HC
  list("F", 1095, 7.8,  95.0, "h", 55.0), # low weight, high HC
  list("M", 180,  13.5, 67.0, "l", 43.5), # high WFL/BMI
  list("F", 180,  4.2,  67.0, "l", 42.5), # low WFL/BMI
  list("M", 1460, 28.0, 100.0, "h", 50.0),# high WFH/BMI
  list("F", 1460, 9.0,  100.0, "h", 49.0) # low WFH/BMI
)
for (ex in extremes) {
  results <- add_case(results, ex[[1]], ex[[2]], ex[[3]], ex[[4]], ex[[5]], ex[[6]])
}

cat(toJSON(results, auto_unbox = TRUE, pretty = TRUE, na = "null"))
