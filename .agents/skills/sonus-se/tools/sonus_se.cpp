// sonus_se: makes, measures and compares sound effects written as formulas (se.hpp). Needs only a C++20 compiler.
#include <cstdio>
#include <cstdlib>
#include <chrono>
#include <iostream>
#include <sstream>

#include "fit.hpp"

namespace {

using io::Samples;

[[noreturn]] void stop(const std::string& why, int code = 2) {
    std::fprintf(stderr, "sonus_se: %s\n", why.c_str());
    std::exit(code);
}

std::string file_text(const std::string& path) {
    std::error_code ignored;
    if (!std::filesystem::is_regular_file(path, ignored)) stop("no such file: " + path);
    std::ifstream f(path, std::ios::binary);
    if (!f) stop("can't read " + path);
    return {std::istreambuf_iterator<char>(f), std::istreambuf_iterator<char>()};
}

se::Sound recipe(const std::string& path) {
    std::string why;
    se::Sound s = se::parse(file_text(path), why);
    if (!why.empty()) stop(path + ", " + why);
    return s;
}

bool is_recipe(const std::string& path) { return path.size() > 3 && path.compare(path.size() - 3, 3, ".se") == 0; }

Samples sound_of(const std::string& path, std::uint64_t seed = 0) {
    if (is_recipe(path)) {
        const std::vector<float> x = se::render(recipe(path), fit::kRate, seed);
        return {x.begin(), x.end()};
    }
    Samples x;
    std::string why;
    if (!io::read_wav(path, x, why)) stop(why);
    if (std::none_of(x.begin(), x.end(), [](double v) { return std::fabs(v) > 1e-5; })) stop("silent: " + path);
    return x;
}

Samples levelled(Samples x, double peak) {
    double top = 0;
    for (const double v : x) top = std::max(top, std::fabs(v));
    if (top > 0) for (double& v : x) v *= peak / top;
    return x;
}

// A variation: the recipe's own seed plus `step`.
Samples another(const std::string& path, std::uint64_t step) { return levelled(sound_of(path, is_recipe(path) ? recipe(path).seed + step : 0), 0.7); }

int render(const std::vector<std::string>& a) {
    if (a.size() < 2) stop("render RECIPE.se OUT.wav [SEED]");
    const std::uint64_t seed = a.size() > 2 ? std::strtoull(a[2].c_str(), nullptr, 10) : 0;
    const se::Sound s = recipe(a[0]);
    const auto from = std::chrono::steady_clock::now();
    const std::vector<float> x = se::render(s, fit::kRate, seed);
    const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - from).count();
    if (!io::write_wav(a[1], x)) stop("can't write " + a[1]);
    std::printf("%s: %.3f s, made in %.1f ms -> %s\n", s.name.c_str(), static_cast<double>(x.size()) / fit::kRate, ms, a[1].c_str());
    return 0;
}

int measure(const std::vector<std::string>& a) {
    if (a.empty()) stop("measure FILE.wav|RECIPE.se ...");
    for (const std::string& path : a) {
        const fit::Look l = fit::look(sound_of(path));
        std::printf("%s\n  length %.3f s, starts at %.1f ms, falls by 40 dB within %.0f ms, peak %.3f, loudest 50 ms %.1f dB, centre %.0f Hz\n", path.c_str(), l.length, l.onset * 1e3, l.fall * 1e3, l.peak, l.loud, l.centre);
        std::printf("  energy: <150 Hz %.0f dB, <500 %.0f, <2000 %.0f, <6000 %.0f, above %.0f\n  strongest lines:", l.share[0], l.share[1], l.share[2], l.share[3], l.share[4]);
        for (const auto& [hz, db] : l.lines) std::printf(" %.0f Hz (%.0f)", hz, db);
        std::printf("\n");
    }
    return 0;
}

int fit_wav(const std::vector<std::string>& a) {
    if (a.size() < 2) stop("fit IN.wav OUT.se [MOST_TONES]");
    const int most = a.size() > 2 ? std::clamp(std::atoi(a[2].c_str()), 0, 64) : 24;
    std::string name = std::filesystem::path(a[1]).stem().string();
    for (char& c : name) if (c == ' ' || c == '#' || c == '=') c = '-';
    const Samples x = sound_of(a[0]);
    if (x.size() > static_cast<std::size_t>(12 * fit::kRate)) stop("longer than 12 s: fit single sounds");
    fit::Report r;
    const se::Sound s = fit::from_wav(x, name, most, r);
    if (r.tones + r.noises == 0) stop("nothing in it lasts long enough to be fitted; write this one by hand", 1);
    const std::string text = "# Fitted from a WAV by sonus_se fit. Every line may be edited; see references/recipe.md.\n" + fit::text_of(s);
    std::string why;
    se::parse(text, why);
    if (!why.empty()) stop("the fitted recipe can't be read back: " + why, 1);
    if (!io::save(a[1], text)) stop("can't write " + a[1]);
    std::printf("%s: %d tones (%.0f%% of the energy), %d noise bands%s, %zu bytes -> %s\n", name.c_str(), r.tones, 100 * r.tonal_share, r.noises,
                r.density > 0 ? (", crackle at " + std::to_string(static_cast<int>(r.density)) + " blows/s").c_str() : "", text.size(), a[1].c_str());
    return 0;
}

// The same rules for every sound that goes into a game.
int check(const std::vector<std::string>& a) {
    if (a.empty()) stop("check RECIPE.se ...");
    int bad = 0;
    for (const std::string& path : a) {
        const std::string text = file_text(path);
        const se::Sound s = recipe(path);
        std::vector<std::string> wrong;
        for (const std::uint64_t seed : {std::uint64_t{0}, s.seed + 1, s.seed + 2, s.seed + 3}) {
            const std::vector<double> raw = se::render_raw(s, fit::kRate, seed);
            const std::vector<float> x = se::render(s, fit::kRate, seed);
            double top = 0, late = 0;
            bool finite = true;
            for (const double v : raw) { finite = finite && std::isfinite(v); top = std::max(top, std::fabs(v)); }
            const std::string which = seed == 0 ? "" : " (seed " + std::to_string(seed) + ")";
            if (!finite) wrong.push_back("a value isn't finite" + which);
            if (top <= 1e-6) { wrong.push_back("silent" + which); continue; }
            // From silence to a third of the peak within two samples, at the start or after a pause.
            std::size_t quiet = 48;
            for (std::size_t i = 0; i < x.size(); ++i) {
                if (quiet >= 48 && std::max(std::fabs(x[i]), i + 1 < x.size() ? std::fabs(x[i + 1]) : 0.0f) > 0.35 * s.peak) {
                    wrong.push_back("jumps out of silence at " + std::to_string(i / 48) + " ms, which clicks: let the envelope rise from -60 dB over 1 ms" + which);
                    break;
                }
                quiet = std::fabs(x[i]) < 0.003 * s.peak ? quiet + 1 : 0;
            }
            const std::size_t tail = std::min<std::size_t>(480, raw.size() / 8);
            for (std::size_t i = raw.size() - tail; i < raw.size(); ++i) late = std::max(late, std::fabs(raw[i]) / top);
            if (late > 0.03) wrong.push_back("still sounds when it ends: make it longer or let it fade" + which);
        }
        if (text.size() > 10000) wrong.push_back("the recipe is larger than 10,000 bytes");
        std::printf("%s: %s, %zu bytes, %.2f s\n", path.c_str(), wrong.empty() ? "pass" : "FAIL", text.size(), s.length);
        for (const std::string& w : wrong) std::printf("  - %s\n", w.c_str());
        bad += wrong.empty() ? 0 : 1;
    }
    return bad == 0 ? 0 : 1;
}

int compare(const std::vector<std::string>& a) {
    if (a.size() < 2) stop("compare APPROVED.wav RECIPE.se|OTHER.wav [LIMIT_DB]");
    const Samples want = levelled(sound_of(a[0]), 0.7), got = levelled(sound_of(a[1]), 0.7);
    const fit::Look w = fit::look(want), g = fit::look(got);
    const double d = fit::distance(want, got);
    const double late = fit::later(want, got);
    const double own = is_recipe(a[1]) ? fit::distance(another(a[1], 1), another(a[1], 2)) : 0;
    // Chance alone sets two takes of a crackle this far apart, so no more can be asked of the formula.
    const double limit = a.size() > 2 ? std::atof(a[2].c_str()) : std::max(6.0, own + 0.5);
    std::printf("difference %.1f dB on average (limit %.1f)", d, limit);
    if (own > 0) std::printf("; two seeds of this recipe differ by %.1f dB", own);
    std::printf("\n  falls by 40 dB within: %.0f -> %.0f ms\n  later than the WAV by: %.0f ms\n  loudest 50 ms at equal peak: %.1f -> %.1f dB\n  centre: %.0f -> %.0f Hz\n", w.fall * 1e3, g.fall * 1e3, late * 1e3, w.loud, g.loud, w.centre, g.centre);
    std::vector<std::string> wrong;
    if (d > limit) wrong.push_back("the average difference is above the limit");
    if (std::fabs(w.fall - g.fall) > std::max(0.03, 0.25 * w.fall)) wrong.push_back("the length differs by more than a quarter");
    if (std::fabs(late) > 0.010) wrong.push_back("it comes at another time");
    for (const double hz : fit::lost_partials(want, got)) wrong.push_back("the tone at " + std::to_string(std::lround(hz)) + " Hz is missing or off pitch");
    for (const double hz : fit::lost_partials(got, want)) wrong.push_back("a tone at " + std::to_string(std::lround(hz)) + " Hz that the WAV doesn't have");
    if (std::fabs(w.loud - g.loud) > 3.0) wrong.push_back("the loudness at equal peak differs by more than 3 dB");
    std::printf("%s\n", wrong.empty() ? "pass" : "FAIL");
    for (const std::string& x : wrong) std::printf("  - %s\n", x.c_str());
    return wrong.empty() ? 0 : 1;
}

// For listening: approved, pause, formula, pause, formula with another seed.
int pair(const std::vector<std::string>& a) {
    if (a.size() < 3) stop("pair APPROVED.wav RECIPE.se OUT.wav");
    Samples out;
    const Samples pause(static_cast<std::size_t>(0.6 * fit::kRate), 0.0);
    for (const Samples& x : {levelled(sound_of(a[0]), 0.7), levelled(sound_of(a[1]), 0.7), another(a[1], 1)}) {
        out.insert(out.end(), x.begin(), x.end());
        out.insert(out.end(), pause.begin(), pause.end());
    }
    if (!io::write_wav(a[2], out)) stop("can't write " + a[2]);
    std::printf("approved, formula, formula with another seed -> %s\n", a[2].c_str());
    return 0;
}

// Sounds one after the other at the loudness they have, such as a set in the order of the game.
int join(const std::vector<std::string>& a) {
    if (a.size() < 3) stop("join OUT.wav GAP_MS FILE ...");
    const double gap = std::atof(a[1].c_str());
    if (!(gap >= 0 && gap <= 10000)) stop("the gap must be from 0 to 10000 ms");
    Samples out;
    for (std::size_t i = 2; i < a.size(); ++i) {
        const Samples x = sound_of(a[i]);
        std::printf("%8.0f ms  %s\n", 1e3 * static_cast<double>(out.size()) / fit::kRate, a[i].c_str());
        out.insert(out.end(), x.begin(), x.end());
        out.insert(out.end(), static_cast<std::size_t>(gap * 0.001 * fit::kRate), 0.0);
    }
    if (!io::write_wav(a[0], out)) stop("can't write " + a[0]);
    return 0;
}

int cut(const std::vector<std::string>& a) {
    if (a.size() < 4) stop("cut IN.wav OUT.wav FROM_MS TO_MS");
    const Samples x = sound_of(a[0]);
    const double from = std::atof(a[2].c_str()), to = std::atof(a[3].c_str());
    const auto i = static_cast<std::size_t>(std::max(0.0, from) * 0.001 * fit::kRate), j = std::min(x.size(), static_cast<std::size_t>(std::max(0.0, to) * 0.001 * fit::kRate));
    if (i >= j) stop("nothing between " + a[2] + " and " + a[3] + " ms");
    if (!io::write_wav(a[1], Samples(x.begin() + static_cast<std::ptrdiff_t>(i), x.begin() + static_cast<std::ptrdiff_t>(j)))) stop("can't write " + a[1]);
    return 0;
}

int picture(const std::vector<std::string>& a) {
    if (a.size() < 2) stop("picture OUT.png FILE ...");
    std::vector<Samples> rows;
    for (std::size_t i = 1; i < a.size(); ++i) rows.push_back(sound_of(a[i]));
    if (!io::picture(a[0], rows)) stop("can't write " + a[0]);
    std::printf("%zu rows from top to bottom -> %s\n", rows.size(), a[0].c_str());
    return 0;
}

}  // namespace

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    const std::vector<std::string> rest(argv + std::min(argc, 2), argv + argc);
    if (what == "render") return render(rest);
    if (what == "measure") return measure(rest);
    if (what == "fit") return fit_wav(rest);
    if (what == "check") return check(rest);
    if (what == "compare") return compare(rest);
    if (what == "pair") return pair(rest);
    if (what == "picture") return picture(rest);
    if (what == "join") return join(rest);
    if (what == "cut") return cut(rest);
    std::fputs("sonus_se render RECIPE.se OUT.wav [SEED]\n         measure FILE ...\n         check RECIPE.se ...\n         picture OUT.png FILE ...\n"
               "         join OUT.wav GAP_MS FILE ...\n         cut IN.wav OUT.wav FROM_MS TO_MS\n         fit IN.wav OUT.se [MOST_TONES]\n"
               "         compare APPROVED.wav RECIPE.se|OTHER.wav [LIMIT_DB]\n         pair APPROVED.wav RECIPE.se OUT.wav\nFILE is a WAV or a recipe.\n", stderr);
    return 2;
}
