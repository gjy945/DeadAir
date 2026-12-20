// Standalone level baker. No Embree, compiler or runtime ray tracing is needed on the player machine.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <embree4/rtcore.h>
#include <jpeglib.h>
#include <omp.h>
#include <stdexcept>
#include <unordered_map>
#include <vector>

using namespace std;
struct V {
  float x, y, z;
  V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
  V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
  V operator*(V b) const { return {x * b.x, y * b.y, z * b.z}; }
  V operator*(float k) const { return {x * k, y * k, z * k}; }
  float dot(V b) const { return x * b.x + y * b.y + z * b.z; }
};
struct Face {
  V p, n;
  float w, h;
  V albedo;
  V right() const { return n.y ? V{1, 0, 0} : V{n.z, 0, -n.x}; }
  V up() const { return n.y ? V{0, 0, -n.y} : V{0, 1, 0}; }
  V point(float u, float v) const { return p + right() * (w * (u - .5f)) + up() * (h * (v - .5f)); }
};
struct Lamp {
  V p, tint;
  float nx, nz, rx, ry;
};
struct Tri {
  unsigned a, b, c;
};
FILE *source;
RTCDevice device;
RTCScene scene;
unsigned shell;
int level, cols, rows, faceCount;
constexpr int N = 30, T = N + 2, block = N * N;
vector<Face> faces;
vector<Lamp> lamps;
vector<V> direct, previous, nextBounce;
vector<vector<unsigned>> nearLights;

template <class A> void read(A *dst, size_t n = 1) {
  if (fread(dst, sizeof(A), n, source) != n)
    throw runtime_error("Short scene file");
}
int integer() {
  int n;
  read(&n);
  return n;
}

unsigned geom(RTCScene target, int nv, int nt, bool architecture = false) {
  auto g = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_TRIANGLE);
  auto verts = (V *)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, sizeof(V), nv);
  auto tris = (Tri *)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, sizeof(Tri), nt);
  if (!architecture) {
    read(verts, nv);
    read(tris, nt);
  } else
    for (unsigned i = 0; i < faces.size(); i++) {
      auto &f = faces[i];
      unsigned k = 4 * i;
      verts[k] = f.point(0, 0);
      verts[k + 1] = f.point(1, 0);
      verts[k + 2] = f.point(0, 1);
      verts[k + 3] = f.point(1, 1);
      tris[i * 2] = {k, k + 1, k + 2};
      tris[i * 2 + 1] = {k + 3, k + 2, k + 1};
    }
  rtcCommitGeometry(g);
  unsigned id = rtcAttachGeometry(target, g);
  rtcReleaseGeometry(g);
  return id;
}
void load() {
  level = integer();
  cols = integer();
  rows = integer();
  faceCount = integer();
  lamps.resize(integer());
  read(lamps.data(), lamps.size());
  for (;;) {
    int nv = integer(), nt = integer();
    if (!nv)
      break;
    geom(scene, nv, nt);
  }
  faces.resize(faceCount);
  read(faces.data(), faceCount);
  shell = geom(scene, 4 * faceCount, 2 * faceCount, true);
  for (;;) {
    int nv = integer(), nt = integer(), instances = integer();
    if (!nv)
      break;
    auto local = rtcNewScene(device);
    geom(local, nv, nt);
    rtcCommitScene(local);
    for (int j = 0; j < instances; j++) {
      float mat[16];
      read(mat, 16);
      auto obj = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_INSTANCE);
      rtcSetGeometryInstancedScene(obj, local);
      rtcSetGeometryTransform(obj, 0, RTC_FORMAT_FLOAT4X4_COLUMN_MAJOR, mat);
      rtcCommitGeometry(obj);
      rtcAttachGeometry(scene, obj);
      rtcReleaseGeometry(obj);
    }
    rtcReleaseScene(local);
  }
  rtcCommitScene(scene);
  if (rtcGetDeviceError(device) != RTC_ERROR_NONE)
    throw runtime_error("Embree setup failed");
  nearLights.resize(faceCount);
  // Include the falloff radius plus the diagonal of the receiving patch.
  for (int id = 0; id < faceCount; id++) {
    auto &f = faces[id];
    for (unsigned j = 0; j < lamps.size(); j++) {
      V v = lamps[j].p - f.p;
      if (v.dot(v) < 164 && f.n.dot(v) > -1.3f)
        nearLights[id].push_back(j);
    }
  }
}

RTCRay ray(V p, V d, float stop) { return {p.x, p.y, p.z, .003f, d.x, d.y, d.z, 0, stop, 0xffffffff, 0, 0}; }
float randomAngle(uint32_t n) {
  n ^= n >> 16;
  n *= 0x7feb352dU;
  n ^= n >> 15;
  n *= 0x846ca68bU;
  n ^= n >> 16;
  return (n >> 8) * (6.283185307f / 16777216.f);
}
float coord(int i) { return .0015f + .997f * (i / float(N - 1)); }
V illumination(int id, V p, int seed) {
  const auto &f = faces[id];
  V value = {};
  for (auto ix : nearLights[id]) {
    const auto &l = lamps[ix];
    bool bulb = l.rx < 0;
    bool window = l.nx || l.nz;
    V dir = l.p - p;
    float r2 = dir.dot(dir);
    float facing = dir.dot(f.n);
    if (r2 > 106 || facing < -.07f)
      continue;
    float factor = bulb ? sqrtf(r2) : window ? -(dir.x * l.nx + dir.z * l.nz) : dir.y;
    if (factor <= 0)
      continue;
    float gain = (bulb         ? 2.f
                  : window     ? 13.f
                  : level == 2 ? 29.f
                  : level == 8 ? 16.f
                               : 10.7f) *
                 max(0.f, 1 - r2 / 106);
    // Importance by incident flux. Near lights and penumbrae sample the entire diffuser.
    int samples = r2 < 15 ? 16 : r2 < 34 ? 8 : 3;
    float flux = 0, angle = randomAngle(seed + ix);
    float cs = cosf(angle), sn = sinf(angle);
    for (int s = 0; s < samples; s++) {
      float r = sqrtf((s + .5f) / samples);
      float a = r * cs * l.rx, b = r * sn * l.ry;
      V v = dir + (window ? V{l.nz * a, b, -l.nx * a} : V{a, 0, b});
      float d2 = v.dot(v);
      float cosine = max(0.f, v.dot(f.n));
      if (cosine > 0) {
        RTCRay shadow = ray(p, v, .998f);
        rtcOccluded1(scene, &shadow);
        if (shadow.tfar >= 0)
          flux += cosine * factor / ((.23f + d2) * (1.83f + d2));
      }
      float old = cs;
      cs = -.737369f * cs - .67549f * sn;
      sn = .67549f * old - .737369f * sn;
    }
    value = value + l.tint * (flux * gain / samples);
  }
  return value;
}

V diffuse(int id, V p, int seed, int rays, float &access) {
  auto &f = faces[id];
  V sum = {};
  float ao = 0;
  const V ax = f.right(), ay = f.up();
  float phi = randomAngle(seed), cs = cosf(phi), sn = sinf(phi);
  for (int k = 0; k < rays; k++) {
    float t = (k + .5f) / rays, r = sqrtf(t);
    V d = ax * (r * cs) + ay * (r * sn) + f.n * sqrtf(1 - t);
    RTCRayHit q{};
    q.ray = ray(p, d, 14.f);
    q.hit.geomID = RTC_INVALID_GEOMETRY_ID;
    q.hit.instID[0] = RTC_INVALID_GEOMETRY_ID;
    rtcIntersect1(scene, &q);
    float distance = q.ray.tfar;
    ao += min(1.f, distance * 1.27f);
    if (q.hit.geomID == shell && q.hit.instID[0] == RTC_INVALID_GEOMETRY_ID) {
      int h = q.hit.primID / 2;
      float u = q.hit.u, v = q.hit.v;
      if (q.hit.primID & 1) {
        u = 1 - u;
        v = 1 - v;
      }
      int x = clamp(int(u * (N - 1) + .5f), 0, N - 1), y = clamp(int(v * (N - 1) + .5f), 0, N - 1);
      V rgb = previous[h * block + y * N + x];
      const auto &hit = faces[h];
      V reflect = hit.albedo * hit.albedo * .57f + V{.104f, .104f, .104f};
      if (level == 2 && hit.n.y > 0)
        reflect = {.092f, .291f, .314f};
      if (hit.n.dot(d) < 0)
        sum = sum + rgb * reflect;
    } else if (q.hit.geomID != RTC_INVALID_GEOMETRY_ID) {
      // Furniture receives a weak neutral return instead of leaking the wall behind it.
      sum = sum + V{.078f, .071f, .06f} * min(1.f, distance * 2.f);
    }
    float old = cs;
    cs = -.737369f * cs - .67549f * sn;
    sn = .67549f * old - .737369f * sn;
  }
  access = ao / rays;
  return sum * (1.f / rays);
}

void bake(int samples) {
  direct.resize(faceCount * block);
#pragma omp parallel for schedule(dynamic, 4)
  for (int id = 0; id < faceCount; id++) {
    auto &f = faces[id];
    for (int y = 0; y < N; y++)
      for (int x = 0; x < N; x++) {
        int k = id * block + y * N + x;
        V p = f.point(coord(x), coord(y)) + f.n * .013f;
        direct[k] = illumination(id, p, k);
      }
  }
  previous = direct;
  nextBounce.resize(direct.size());
  fprintf(stderr, "Level index %d, direct complete\n", level);
  for (int pass = 0; pass < 2; pass++) {
#pragma omp parallel for schedule(dynamic, 4)
    for (int id = 0; id < faceCount; id++) {
      auto &f = faces[id];
      V patch[block];
      for (int y = 0; y < N; y++)
        for (int x = 0; x < N; x++) {
          int k = id * block + y * N + x;
          V p = f.point(coord(x), coord(y)) + f.n * .013f;
          float ao;
          V bounce = diffuse(id, p, k + pass * 12289, pass ? max(6, samples / 2) : samples, ao);
          if (!pass)
            bounce = bounce + V{.101f, .106f, .115f} * ao;
          patch[y * N + x] = bounce;
        }
      // Filter returned energy on this face only. Keep the direct-light penumbra separate.
      for (int y = 0; y < N; y++)
        for (int x = 0; x < N; x++) {
          V sum = {};
          float weight = 0;
          for (int j = max(0, y - 2); j <= min(N - 1, y + 2); j++)
            for (int i = max(0, x - 2); i <= min(N - 1, x + 2); i++) {
              float w = (3 - abs(i - x)) * (3 - abs(j - y));
              sum = sum + patch[j * N + i] * w;
              weight += w;
            }
          int k = id * block + y * N + x;
          nextBounce[k] = sum * (1.f / weight);
          direct[k] = direct[k] + nextBounce[k];
        }
    }
    previous.swap(nextBounce);
  }
}
// Adjacent charts have independent sample patterns. Weld coincident edges of coplanar patches
// before making their gutters, including four-way floor junctions. Never weld across a corner.
void joinEdges() {
  struct Edge {
    V flux = {};
    unsigned samples = 0;
  };
  unordered_map<uint64_t, Edge> sums;
  auto key = [](V p, V n) {
    auto mm = [](float x) { return uint64_t(lroundf(x * 1000) + 100); };
    unsigned axis = int(n.x + 2 * n.y + 3 * n.z) + 3;
    return (mm(p.x) << 40) | (mm(p.z) << 20) | (mm(p.y) << 3) | axis;
  };
  for (int pass = 0; pass < 2; pass++)
    for (int id = 0; id < faceCount; id++) {
      auto &f = faces[id];
      for (int side = 0; side < 4; side++)
        for (int k = 0; k < N; k++) {
          if (side >= 2 && (k == 0 || k == N - 1))
            continue;
          int x = side < 2 ? k : (side - 2) * (N - 1), y = side < 2 ? side * (N - 1) : k;
          auto &e = sums[key(f.point(x / float(N - 1), y / float(N - 1)), f.n)];
          auto &v = direct[id * block + y * N + x];
          if (pass == 0) {
            e.flux = e.flux + v;
            e.samples++;
          } else
            v = e.flux * (1.f / e.samples);
        }
    }
}
void save(const char *path) {
  int width = T * cols, height = T * rows;
  vector<unsigned char> pixels(width * height * 3);
  for (int i = 0; i < faceCount; i++) {
    for (int y = -1; y <= N; y++)
      for (int x = -1; x <= N; x++) {
        int target = ((i / cols * T + y + 1) * width + i % cols * T + x + 1) * 3;
        V v = direct[i * block + clamp(y, 0, N - 1) * N + clamp(x, 0, N - 1)];
        auto encode = [](float n) {
          return (unsigned char)clamp(int(255.f * sqrtf(max(0.f, n) / (1.5f + max(0.f, n))) + .5f), 0, 255);
        };
        pixels[target] = encode(v.x);
        pixels[target + 1] = encode(v.y);
        pixels[target + 2] = encode(v.z);
      }
  }
  jpeg_compress_struct dest{};
  jpeg_error_mgr errors;
  dest.err = jpeg_std_error(&errors);
  jpeg_create_compress(&dest);
  FILE *file = fopen(path, "wb");
  if (!file)
    throw runtime_error("Cannot open destination");
  jpeg_stdio_dest(&dest, file);
  dest.image_width = width;
  dest.image_height = height;
  dest.input_components = 3;
  dest.in_color_space = JCS_RGB;
  jpeg_set_defaults(&dest);
  for (int n = 0; n < 3; n++)
    dest.comp_info[n].v_samp_factor = dest.comp_info[n].h_samp_factor = 1;
  jpeg_set_quality(&dest, 97, TRUE);
  jpeg_start_compress(&dest, TRUE);
  while (dest.next_scanline < dest.image_height) {
    unsigned char *ptr = pixels.data() + dest.next_scanline * width * 3;
    jpeg_write_scanlines(&dest, &ptr, 1);
  }
  jpeg_finish_compress(&dest);
  jpeg_destroy_compress(&dest);
  fclose(file);
}
int main(int argc, char **argv) {
  if (argc < 3)
    return 2;
  double start = omp_get_wtime();
  source = fopen(argv[1], "rb");
  if (!source)
    return 2;
  device = rtcNewDevice(nullptr);
  if (!device)
    return 3;
  scene = rtcNewScene(device);
  load();
  fclose(source);
  bake(argc > 3 ? max(6, atoi(argv[3])) : 24);
  joinEdges();
  save(argv[2]);
  rtcReleaseScene(scene);
  rtcReleaseDevice(device);
  fprintf(stderr, "%d faces, %zu lights, %.2f s\n", faceCount, lamps.size(), omp_get_wtime() - start);
}
