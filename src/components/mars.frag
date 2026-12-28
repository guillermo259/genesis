#version 300 es
precision highp float;
in vec2 xy;
out vec4 pixel;
uniform sampler2D terrain;
uniform sampler2D weather;
uniform float turn;
uniform float progress;
uniform float edge;
const float PI = 3.14159265;

// Dielectric GGX with Schlick Fresnel and Smith visibility.
float specular(vec3 N, vec3 V, vec3 L, float roughness) {
  vec3 H = normalize(L + V);
  float nh = max(dot(N,H),0.);
  float nl = max(dot(N,L),0.);
  float nv = max(dot(N,V),.001);
  float a2 = pow(roughness,4.);
  float d = nh*nh*(a2-1.)+1.;
  float D = a2 / (PI*d*d);
  float k = (roughness+1.)*(roughness+1.)*.125;
  float F = .035 + .965*pow(1.-dot(H,V),5.);
  return F * D * nl / (4.*mix(nv,1.,k)*mix(nl,1.,k));
}

void main() {
  float r = length(xy);
  if (r > 1.) discard;
  vec3 V = vec3(0,0,1);
  vec3 L = normalize(vec3(-.87,.64,.49));
  vec3 sphere = vec3(xy, sqrt(max(0.,1.-r*r)));

  // Analytic sphere, tilted axis and equirectangular texture coordinates.
  vec3 p = sphere;
  p.xy = mat2(.978,.208,-.208,.978)*p.xy;
  p.yz = mat2(.993,.118,-.118,.993)*p.yz;
  vec2 uv = vec2(.295-turn+atan(p.x,p.z)/(2.*PI),.5-asin(clamp(p.y,-1.,1.))/PI);
  vec3 rock = texture(terrain,uv).rgb;
  vec2 texel = 1./vec2(textureSize(terrain,0));
  vec2 slope = vec2(
    texture(terrain,uv+vec2(texel.x,0)).r - texture(terrain,uv-vec2(texel.x,0)).r,
    texture(terrain,uv-vec2(0,texel.y)).r - texture(terrain,uv+vec2(0,texel.y)).r
  );
  float height = textureLod(terrain,uv,3.).r*.6+rock.r*.4;
  float wet = smoothstep(.09,.88,progress);
  float sea = smoothstep(.1,.19,progress)*(1.-smoothstep(.28+wet*.46,.3+wet*.46,height));
  float green = smoothstep(.27,.75,progress)*(1.-smoothstep(.85,1.05,height));
  vec3 albedo = max(vec3(0.), (rock-vec3(.56,.28,.17))*1.17+vec3(.61,.232,.125));
  albedo = mix(albedo,vec3(.19,.42,.17)*rock.rrr*1.2,green);
  albedo = mix(albedo,vec3(.025,.21,.39)*(.55+height),sea);
  // Early milestones are visible even before the first ocean forms.
  if (progress >= .02 && progress < .07) {
    float frost = smoothstep(.86,.99,height + abs(p.y)*.07);
    albedo = mix(albedo,vec3(.87,.91,1.),frost*.36*(1.-smoothstep(.045,.07,progress)));
  }
  float clouds = 0.;
  if (progress >= .04) {
    vec2 wind = uv+vec2(turn*.68,0.);
    clouds = texture(weather,wind).r * .71 + texture(weather,wind*3.+vec2(.31,turn)).r*.29;
    clouds = smoothstep(.28,.86,clouds)*(.35*smoothstep(.04,.1,progress)+.65*smoothstep(.1,.6,progress));
    albedo = mix(albedo,vec3(.84,.89,.99),clouds*.9);
  }

  vec3 N = normalize(sphere + vec3(slope,0.)*(1.-sea)*1.05);
  float daylight = dot(sphere,L);
  float diffuse = max(dot(N,L),0.) * smoothstep(-.15,.16,daylight);
  float gloss = specular(N,V,L,mix(.93-rock.g*.17,.24,sea*(1.-clouds)));
  vec3 light = vec3(2.05,1.84,1.63);
  vec3 linear = (albedo*albedo*diffuse+gloss)*light;
  linear += albedo*albedo*vec3(.009,.014,.028)+vec3(.00045,.0006,.0019);
  vec3 color = sqrt(linear);
  // Sunlit atmospheric scattering, cooler night rim, warm city emission.
  float rim = 1.-sphere.z;
  vec3 air = mix(vec3(1.,.46,.19),vec3(.19,.57,1.),smoothstep(.03,.6,progress));
  float lit = smoothstep(-.22,.88,daylight);
  color += air*(.16*pow(rim,1.6)+.92*pow(rim,6.))*lit;
  color += vec3(.98,.9,.8)*pow(rim,13.)*lit;
  color += vec3(.21,.35,.54)*pow(rim,5.)*(1.-lit)*(.4+wet);
  color += vec3(.21,.043,.009)*exp(-abs(daylight)*5.)*(1.-wet)*rock.r;
  if (progress>.54) {
    float grid = fract(52.982*fract(dot(floor(uv*vec2(1850,925)),vec2(.0671,.00584))));
    color += vec3(1.,.64,.24)*step(.92,grid)*smoothstep(.54,.95,progress)
      * (1.-sea)*(1.-lit)*(1.-smoothstep(.74,.8,height));
  }
  // Compress ocean highlights without clipping the cloud detail.
  color = mix(color, color/(1.+max(color-.72,vec3(0.))*.92), wet);
  pixel = vec4(color,1.-smoothstep(1.-edge,1.,r));
}
