# Generate 32 golden test cases using the official WHO `anthro` R package.
# Usage:
#   install.packages("anthro")
#   install.packages("jsonlite")
#   Rscript scripts/validate/generate_golden.R > tests/fixtures/golden-anthro.json

library(anthro)
library(jsonlite)

cases <- expand.grid(
  sex = c("M", "F"),
  age_days = c(0, 30, 180, 365, 730, 731, 1095, 1825),
  stringsAsFactors = FALSE
)

# Add representative normal and extreme (|z| > 3) measurements
set.seed(42)
results <- list()

for (i in seq_len(nrow(cases))) {
  s <- cases$sex[i]
  d <- cases$age_days[i]
  w <- ifelse(d < 60, 3.3, ifelse(d < 365, 7.8, ifelse(d < 1000, 11.5, 18.0)))
  h <- ifelse(d < 60, 50.0, ifelse(d < 365, 68.0, ifelse(d < 1000, 86.0, 108.0)))
  hc <- ifelse(d < 60, 34.5, ifelse(d < 365, 43.0, ifelse(d < 1000, 48.0, 50.5)))
  measure <- ifelse(d < 731, "l", "h")

  res <- anthro_zscores(
    sex = s,
    age = d,
    is_age_in_month = FALSE,
    weight = w,
    lenhei = h,
    measure = measure,
    headc = hc
  )

  results[[length(results) + 1]] <- list(
    sex = s,
    age_days = d,
    weight = w,
    lenhei = h,
    measure = measure,
    headc = hc,
    zwei = round(res$zwei, 4),
    zlen = round(res$zlen, 4),
    zwfl = round(res$zwfl, 4),
    zhc = round(res$zhc, 4),
    zbmi = round(res$zbmi, 4)
  )
}

# Extreme |z| > 3 cases (both sexes)
extremes <- list(
  list(sex = "M", age_days = 365, weight = 16.5, lenhei = 75.0, measure = "l", headc = 46.0),
  list(sex = "F", age_days = 365, weight = 5.2,  lenhei = 74.0, measure = "l", headc = 45.0),
  list(sex = "M", age_days = 1095, weight = 23.0, lenhei = 96.0, measure = "h", headc = 50.0),
  list(sex = "F", age_days = 1095, weight = 8.0,  lenhei = 95.0, measure = "h", headc = 49.0)
)

for (ex in extremes) {
  res <- anthro_zscores(
    sex = ex$sex,
    age = ex$age_days,
    is_age_in_month = FALSE,
    weight = ex$weight,
    lenhei = ex$lenhei,
    measure = ex$measure,
    headc = ex$headc
  )
  ex$zwei <- round(res$zwei, 4)
  ex$zlen <- round(res$zlen, 4)
  ex$zwfl <- round(res$zwfl, 4)
  ex$zhc <- round(res$zhc, 4)
  ex$zbmi <- round(res$zbmi, 4)
  results[[length(results) + 1]] <- ex
}

cat(toJSON(results, auto_unbox = TRUE, pretty = TRUE))
